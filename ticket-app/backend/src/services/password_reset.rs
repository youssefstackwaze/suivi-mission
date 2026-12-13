//! Password-reset / account-activation links.
//!
//! When an admin creates a member, we email them a one-time link to choose their own
//! password (there is no password returned to the admin anymore). The same machinery would
//! back a future "forgot password" flow.
//!
//! The raw token lives only in the email and the link; we store its SHA-256 hash. Validity =
//! not used AND not expired (24 h). Unknown, expired and used tokens all answer the same, so
//! the endpoint can't be used to probe which links exist.

use chrono::{Duration, Utc};
use uuid::Uuid;

use crate::{
    dto::{ResetPasswordInput, ResetTokenInfo},
    error::AppError,
    mailer::EmailMessage,
    models::{PasswordResetToken, User},
    password,
    state::AppState,
};

/// How long a welcome / reset link stays valid.
const TOKEN_TTL_HOURS: i64 = 24;

/// Same message for unknown, expired and used tokens (no information leak).
fn invalid_link() -> AppError {
    AppError::BadRequest("ce lien est invalide ou a expiré".into())
}

/// Creates a fresh token for `user_id`, superseding any still-pending one, and returns the
/// RAW token (to put in the email link). Only its hash is stored.
pub async fn issue(state: &AppState, user_id: Uuid) -> Result<String, AppError> {
    state.password_resets.invalidate_for_user(user_id).await?;

    let raw = password::generate_reset_token();
    let now = Utc::now();
    let token = PasswordResetToken {
        id: Uuid::new_v4(),
        user_id,
        token_hash: password::hash_reset_token(&raw),
        expires_at: now + Duration::hours(TOKEN_TTL_HOURS),
        created_at: now,
        used_at: None,
    };
    state.password_resets.insert(&token).await?;
    Ok(raw)
}

/// The full link the user clicks, e.g. `http://localhost:5173/reset-password?token=abcd...`.
pub fn reset_url(base_url: &str, raw_token: &str) -> String {
    format!("{base_url}/reset-password?token={raw_token}")
}

/// Builds the welcome email (plain text + a simple HTML version).
pub fn welcome_email(user: &User, reset_url: &str) -> EmailMessage {
    let first_name = &user.first_name;
    let text = format!(
        "Bonjour {first_name},\n\n\
         Un compte vient d'être créé pour vous sur Tickets.\n\
         Pour choisir votre mot de passe et activer votre accès, ouvrez ce lien :\n\n\
         {reset_url}\n\n\
         Ce lien est valable 24 heures et ne peut servir qu'une seule fois.\n\
         Si vous n'êtes pas concerné, ignorez simplement cet email.\n"
    );
    let html = format!(
        "<div style=\"font-family:Arial,Helvetica,sans-serif;color:#1c2230;line-height:1.5\">\
           <h2 style=\"margin:0 0 12px\">Bienvenue sur Tickets 👋</h2>\
           <p>Bonjour {first_name},</p>\
           <p>Un compte vient d'être créé pour vous. Cliquez ci-dessous pour choisir votre \
              mot de passe et activer votre accès :</p>\
           <p style=\"margin:24px 0\">\
             <a href=\"{reset_url}\" \
                style=\"background:#2848c8;color:#fff;text-decoration:none;padding:11px 20px;\
                        border-radius:8px;font-weight:600;display:inline-block\">\
               Définir mon mot de passe</a>\
           </p>\
           <p style=\"color:#5b6475;font-size:13px\">Ce lien est valable 24 heures et ne peut \
              servir qu'une seule fois. Si vous n'êtes pas concerné, ignorez cet email.</p>\
         </div>"
    );
    EmailMessage {
        to_email: user.email.clone(),
        to_name: user.full_name(),
        subject: "Bienvenue sur Tickets — activez votre compte".into(),
        text,
        html,
    }
}

/// Sends the welcome email. Best-effort: on failure we log and return `false` so the caller
/// can tell the admin the email didn't go out (the account is created either way, and the
/// admin still has the link). `false` for the no-op mailer too, so we never claim an email
/// was sent when it wasn't.
pub async fn send_welcome(state: &AppState, user: &User, reset_url: &str) -> bool {
    let message = welcome_email(user, reset_url);
    match state.mailer.send(&message).await {
        Ok(()) => !state.mailer.is_noop(),
        Err(e) => {
            tracing::warn!(to = %user.email, "welcome email failed to send: {e}");
            false
        }
    }
}

/// Loads the valid token for this raw value, or a uniform error. Shared by `check` and `reset`.
async fn valid_token(state: &AppState, raw_token: &str) -> Result<PasswordResetToken, AppError> {
    let hash = password::hash_reset_token(raw_token);
    let token = state
        .password_resets
        .find_by_hash(&hash)
        .await?
        .ok_or_else(invalid_link)?;
    if !token.is_valid_at(Utc::now()) {
        return Err(invalid_link());
    }
    Ok(token)
}

/// GET /auth/reset-password: used by the front to greet the user and detect a dead link
/// before showing the form.
pub async fn check(state: &AppState, raw_token: &str) -> Result<ResetTokenInfo, AppError> {
    let token = valid_token(state, raw_token).await?;
    let user = state
        .users
        .find_by_id(token.user_id)
        .await?
        .ok_or_else(invalid_link)?; // user deleted since the link was issued
    Ok(ResetTokenInfo {
        email: user.email,
        first_name: user.first_name,
    })
}

/// POST /auth/reset-password: sets the user's password and consumes the token (single-use).
pub async fn reset(state: &AppState, input: ResetPasswordInput) -> Result<(), AppError> {
    let token = valid_token(state, &input.token).await?;
    password::validate_new_password(&input.new_password)?;

    let mut user = state
        .users
        .find_by_id(token.user_id)
        .await?
        .ok_or_else(invalid_link)?;

    user.password_hash = password::hash_password_async(input.new_password).await?;
    user.must_change_password = false;
    user.updated_at = Utc::now();
    if !state.users.update(&user).await? {
        return Err(invalid_link());
    }

    // Consume this token and drop any other pending ones for the user.
    state
        .password_resets
        .mark_used(token.id, Utc::now())
        .await?;
    state.password_resets.invalidate_for_user(user.id).await?;
    Ok(())
}
