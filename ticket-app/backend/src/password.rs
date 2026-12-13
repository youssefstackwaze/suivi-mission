//! Password hashing and rules.
//!
//! Crate choice: `argon2` (RustCrypto, pure Rust, argon2id by default) over `rust-argon2`
//! (older API, less maintained). It produces PHC strings like
//! `$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`: algorithm, parameters and salt are
//! stored inside the string, so verifying needs nothing else.
//!
//! Rust note: hashing is deliberately slow CPU work (tens of milliseconds). Inside an async
//! handler it would block one of Tokio's worker threads, so request handlers use the
//! `*_async` versions below, which run it through `tokio::task::spawn_blocking`.

use argon2::{
    password_hash::{
        rand_core::{OsRng, RngCore},
        PasswordHash, PasswordHasher, PasswordVerifier, SaltString,
    },
    Argon2,
};
use sha2::{Digest, Sha256};

use crate::error::AppError;

pub const MIN_PASSWORD_LEN: usize = 8;

/// Length of an admin-generated temporary password.
pub const TEMP_PASSWORD_LEN: usize = 12;

/// Crockford base32 alphabet: 32 characters (a power of two, so `byte & 31` maps a random
/// byte to a character with no modulo bias) and no ambiguous ones (0/O, 1/I/L excluded).
const TEMP_ALPHABET: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/// Hashes with argon2id and a fresh random salt (OsRng = the OS's secure generator).
pub fn hash_password(plain: &str) -> Result<String, AppError> {
    let salt = SaltString::generate(&mut OsRng);
    // `Argon2::default()` = argon2id, version 0x13, OWASP-recommended parameters.
    Argon2::default()
        .hash_password(plain.as_bytes(), &salt)
        .map(|hash| hash.to_string())
        .map_err(|e| AppError::Internal(format!("password hashing failed: {e}")))
}

/// `false` for a wrong password AND for a malformed stored hash: either way, no login.
pub fn verify_password(plain: &str, stored_hash: &str) -> bool {
    let Ok(parsed) = PasswordHash::new(stored_hash) else {
        tracing::error!("stored password hash is not a valid PHC string");
        return false;
    };
    Argon2::default()
        .verify_password(plain.as_bytes(), &parsed)
        .is_ok()
}

/// `hash_password` on Tokio's blocking thread pool, for request handlers.
///
/// Rust note: the closure runs on another thread, possibly after the caller's borrows are
/// gone, so it must own its data (`move` + an owned `String`, not a `&str`).
/// `.await` gives `Result<_, JoinError>`; a JoinError only happens if the closure panicked.
/// Here the closure itself returns a `Result`, so we get `Result<Result<String, AppError>,
/// JoinError>`: the trailing `?` handles the outer one, the inner one is returned as is.
pub async fn hash_password_async(plain: String) -> Result<String, AppError> {
    tokio::task::spawn_blocking(move || hash_password(&plain))
        .await
        .map_err(|e| AppError::Internal(format!("password hashing panicked: {e}")))?
}

/// `verify_password` on Tokio's blocking thread pool, for request handlers.
pub async fn verify_password_async(plain: String, stored_hash: String) -> Result<bool, AppError> {
    tokio::task::spawn_blocking(move || verify_password(&plain, &stored_hash))
        .await
        .map_err(|e| AppError::Internal(format!("password check panicked: {e}")))
}

/// Rule from the spec: 8 characters minimum. Counted in characters, not bytes
/// (`len()` on a `String` counts UTF-8 bytes: "é" is 2).
pub fn validate_new_password(plain: &str) -> Result<(), AppError> {
    if plain.chars().count() < MIN_PASSWORD_LEN {
        return Err(AppError::BadRequest(format!(
            "le mot de passe doit contenir au moins {MIN_PASSWORD_LEN} caractères"
        )));
    }
    Ok(())
}

/// A random temporary password from the OS CSPRNG (~60 bits of entropy over 12 chars).
/// The account is created with `must_change_password = true`, so it's used only once.
pub fn generate_temporary_password() -> String {
    let mut bytes = [0u8; TEMP_PASSWORD_LEN];
    OsRng.fill_bytes(&mut bytes);
    // `b & 31` is in 0..32, a valid index into the 32-char alphabet.
    bytes
        .iter()
        .map(|b| TEMP_ALPHABET[(b & 31) as usize] as char)
        .collect()
}

/// A password-reset token: 32 random bytes (256 bits) from the OS CSPRNG, hex-encoded so it
/// is URL-safe inside the email link. This is the *raw* value we email but never store.
pub fn generate_reset_token() -> String {
    let mut bytes = [0u8; 32];
    OsRng.fill_bytes(&mut bytes);
    // Lowercase hex: 32 bytes -> 64 characters.
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

/// SHA-256 (hex) of a raw reset token. The token has full entropy, so a fast hash is enough
/// (unlike user passwords, which need the slow, salted argon2). We store only this hash, so
/// a dump of the tokens collection can't be turned back into working links.
pub fn hash_reset_token(raw: &str) -> String {
    let digest = Sha256::digest(raw.as_bytes());
    digest.iter().map(|b| format!("{b:02x}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_is_argon2id_salted_and_verifies() {
        let a = hash_password("motdepasse").unwrap();
        let b = hash_password("motdepasse").unwrap();
        assert!(a.starts_with("$argon2id$"));
        assert_ne!(a, b, "a new salt each time");
        assert!(verify_password("motdepasse", &a));
        assert!(!verify_password("mauvais!!", &a));
        assert!(!verify_password("motdepasse", "not-a-hash"));
    }

    #[test]
    fn minimum_length_counts_characters() {
        assert!(validate_new_password("1234567").is_err());
        assert!(validate_new_password("12345678").is_ok());
        assert!(validate_new_password("ééééééé").is_err()); // 7 chars, 14 bytes
    }

    #[test]
    fn temporary_password_has_expected_length_and_alphabet() {
        let p = generate_temporary_password();
        assert_eq!(p.chars().count(), TEMP_PASSWORD_LEN);
        assert!(p.bytes().all(|b| TEMP_ALPHABET.contains(&b)));
        // It must satisfy the minimum-length rule so the new account can be created.
        assert!(validate_new_password(&p).is_ok());
        // Two draws should differ (fixed-length collisions are astronomically unlikely).
        assert_ne!(generate_temporary_password(), generate_temporary_password());
    }
}
