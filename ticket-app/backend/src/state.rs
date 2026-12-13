//! Shared application state, cloned into every request by Axum.
//!
//! Rust note: `Arc` = atomically reference-counted pointer. Cloning an `Arc` doesn't
//! copy the repo, it just bumps a counter, so cloning `AppState` per request is cheap.
//! `dyn TicketRepo` = "some type implementing TicketRepo, decided at runtime", which is
//! what lets us choose memory or MongoDB at startup without changing handlers.

use std::path::{Path, PathBuf};
use std::sync::Arc;

use crate::jwt::JwtKeys;
use crate::mailer::{Mailer, NoopMailer, SendGridMailer};
use crate::repo::{
    memory, mongo, BusinessRoleRepo, PasswordResetRepo, RepoError, TeamRepo, TicketRepo, UserRepo,
};

#[derive(Clone)]
pub struct AppState {
    pub teams: Arc<dyn TeamRepo>,
    pub users: Arc<dyn UserRepo>,
    pub tickets: Arc<dyn TicketRepo>,
    pub business_roles: Arc<dyn BusinessRoleRepo>,
    pub password_resets: Arc<dyn PasswordResetRepo>,
    /// Signs and verifies login tokens (cheap to clone: an `Arc` inside).
    pub jwt: JwtKeys,
    /// Sends outgoing email (SendGrid in prod, a no-op in dev/tests). `Arc`: cheap to clone.
    pub mailer: Arc<dyn Mailer>,
    /// Front-end origin for links in emails (e.g. the reset link), no trailing slash.
    pub base_url: String,
}

impl AppState {
    pub fn from_fixtures(dir: &Path, jwt: JwtKeys) -> Result<Self, RepoError> {
        let (teams, users, tickets, business_roles) = memory::load_fixtures(dir)?;
        Ok(Self {
            teams: Arc::new(teams),
            users: Arc::new(users),
            tickets: Arc::new(tickets),
            business_roles: Arc::new(business_roles),
            password_resets: Arc::new(memory::MemoryPasswordResetRepo::new()),
            jwt,
            // Default to no-op; `from_env` swaps in SendGrid when configured. So tests and the
            // `memory` repo never send real email, even if a .env has SendGrid keys.
            mailer: Arc::new(NoopMailer),
            base_url: base_url_from_env(),
        })
    }

    pub async fn from_mongo(uri: &str, db_name: &str, jwt: JwtKeys) -> Result<Self, RepoError> {
        let db = mongo::connect(uri, db_name).await?;
        mongo::ensure_indexes(&db).await?;
        let (teams, users, tickets) = mongo::repos(&db);
        let business_roles = mongo::business_role_repo(&db);
        let password_resets = mongo::password_reset_repo(&db);
        Ok(Self {
            teams: Arc::new(teams),
            users: Arc::new(users),
            tickets: Arc::new(tickets),
            business_roles: Arc::new(business_roles),
            password_resets: Arc::new(password_resets),
            jwt,
            mailer: Arc::new(NoopMailer),
            base_url: base_url_from_env(),
        })
    }

    /// Picks the storage from environment variables (see `.env.example`):
    /// - `REPO=memory` (default): JSON fixtures from `FIXTURES_DIR` or `backend/fixtures`
    /// - `REPO=mongo`: needs `MONGODB_URI` and `MONGODB_DB`
    ///
    /// `JWT_SECRET` is required in both cases.
    /// Returns a human-readable description of what was chosen, for the startup log.
    pub async fn from_env() -> Result<(Self, String), String> {
        let jwt = JwtKeys::from_env()?;
        let repo = std::env::var("REPO").unwrap_or_else(|_| "memory".into());
        let (mut state, storage) = match repo.as_str() {
            "memory" => {
                let dir = fixtures_dir();
                let state = Self::from_fixtures(&dir, jwt).map_err(|e| e.to_string())?;
                (state, format!("memory (fixtures: {})", dir.display()))
            }
            "mongo" => {
                let (uri, db) = mongo_env()?;
                let state = Self::from_mongo(&uri, &db, jwt)
                    .await
                    .map_err(|e| format!("MongoDB connection failed: {e}"))?;
                (state, format!("mongo (database: {db})"))
            }
            other => return Err(format!("REPO must be 'memory' or 'mongo', got '{other}'")),
        };
        // Only the production path reads SendGrid config, so tests/constructors stay offline.
        state.mailer = mailer_from_env();
        Ok((state, storage))
    }
}

/// Front-end origin for links in emails. `APP_BASE_URL`, default the Vite dev server.
/// Any trailing slash is trimmed so `format!("{base}/reset-password")` is always clean.
pub fn base_url_from_env() -> String {
    std::env::var("APP_BASE_URL")
        .ok()
        .map(|v| v.trim_end_matches('/').to_string())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| "http://localhost:5173".into())
}

/// SendGrid when `SENDGRID_API_KEY` and `SENDGRID_FROM_EMAIL` are both set, else a no-op
/// mailer (emails are logged, not sent). `SENDGRID_FROM_NAME` is optional.
fn mailer_from_env() -> Arc<dyn Mailer> {
    let api_key = std::env::var("SENDGRID_API_KEY")
        .ok()
        .filter(|v| !v.trim().is_empty());
    let from_email = std::env::var("SENDGRID_FROM_EMAIL")
        .ok()
        .filter(|v| !v.trim().is_empty());
    match (api_key, from_email) {
        (Some(api_key), Some(from_email)) => {
            let from_name = std::env::var("SENDGRID_FROM_NAME")
                .ok()
                .filter(|v| !v.trim().is_empty())
                .unwrap_or_else(|| "Tickets".into());
            // `Client::builder().build()` only fails if the TLS backend can't init: fall back
            // to no-op rather than crash the server over email config.
            match reqwest::Client::builder().build() {
                Ok(client) => {
                    tracing::info!("email: SendGrid enabled (from {from_email})");
                    Arc::new(SendGridMailer::new(client, api_key, from_email, from_name))
                }
                Err(e) => {
                    tracing::error!("email: could not build HTTP client ({e}); emails disabled");
                    Arc::new(NoopMailer)
                }
            }
        }
        _ => {
            tracing::warn!(
                "email: SENDGRID_API_KEY / SENDGRID_FROM_EMAIL not set — welcome emails are logged, not sent"
            );
            Arc::new(NoopMailer)
        }
    }
}

pub fn fixtures_dir() -> PathBuf {
    std::env::var("FIXTURES_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("fixtures"))
}

/// Reads MONGODB_URI and MONGODB_DB, with a clear message if one is missing.
pub fn mongo_env() -> Result<(String, String), String> {
    let uri =
        std::env::var("MONGODB_URI").map_err(|_| "MONGODB_URI is not set (see .env.example)")?;
    let db = std::env::var("MONGODB_DB").map_err(|_| "MONGODB_DB is not set (see .env.example)")?;
    Ok((uri, db))
}
