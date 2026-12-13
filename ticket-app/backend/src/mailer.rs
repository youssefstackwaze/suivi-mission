//! Outgoing email.
//!
//! One trait, two implementations, chosen at startup like the repositories:
//! - `SendGridMailer`: calls the SendGrid v3 HTTP API (`POST /v3/mail/send`).
//! - `NoopMailer`: sends nothing, just logs. Used in tests, in the `memory` repo, and
//!   whenever `SENDGRID_API_KEY` isn't set, so dev and CI never hit the network.
//!
//! Crate choice: `reqwest` calling the REST API directly, rather than the `sendgrid` wrapper
//! crate (thin, uneven maintenance) or `lettre` (SMTP, not the API). One dependency, and the
//! payload stays visible here.
//!
//! Rust note: `#[async_trait]` + `Arc<dyn Mailer>` lets `AppState` hold "some mailer decided
//! at runtime", exactly like the repo traits.

use async_trait::async_trait;

/// A ready-to-send message. Both `text` and `html` are provided; clients show one or the other.
#[derive(Debug, Clone)]
pub struct EmailMessage {
    pub to_email: String,
    pub to_name: String,
    pub subject: String,
    pub text: String,
    pub html: String,
}

#[derive(Debug, thiserror::Error)]
pub enum MailError {
    #[error("email transport error: {0}")]
    Transport(String),
    /// The provider accepted the request but answered with a non-success status.
    #[error("email provider rejected the message (status {status}): {body}")]
    Provider { status: u16, body: String },
}

#[async_trait]
pub trait Mailer: Send + Sync {
    /// Best-effort from the caller's point of view: callers log the error and carry on,
    /// they don't fail the request because an email didn't go out.
    async fn send(&self, message: &EmailMessage) -> Result<(), MailError>;

    /// True for the mailer that doesn't actually send (so callers can report "email sent"
    /// honestly). Overridden by `NoopMailer`.
    fn is_noop(&self) -> bool {
        false
    }
}

/// Logs the message instead of sending it. In dev the log line carries the full body, so a
/// developer without SendGrid configured can still read the reset link and click it.
pub struct NoopMailer;

#[async_trait]
impl Mailer for NoopMailer {
    async fn send(&self, message: &EmailMessage) -> Result<(), MailError> {
        tracing::info!(
            to = %message.to_email,
            subject = %message.subject,
            "email not sent (no mailer configured) — body follows:\n{}",
            message.text,
        );
        Ok(())
    }

    fn is_noop(&self) -> bool {
        true
    }
}

/// Sends through SendGrid's v3 API.
pub struct SendGridMailer {
    client: reqwest::Client,
    api_key: String,
    from_email: String,
    from_name: String,
}

const SENDGRID_URL: &str = "https://api.sendgrid.com/v3/mail/send";

impl SendGridMailer {
    pub fn new(
        client: reqwest::Client,
        api_key: String,
        from_email: String,
        from_name: String,
    ) -> Self {
        Self {
            client,
            api_key,
            from_email,
            from_name,
        }
    }
}

#[async_trait]
impl Mailer for SendGridMailer {
    async fn send(&self, message: &EmailMessage) -> Result<(), MailError> {
        // Built with serde_json rather than a typed struct: the shape is small and local.
        let payload = serde_json::json!({
            "personalizations": [{
                "to": [{ "email": message.to_email, "name": message.to_name }]
            }],
            "from": { "email": self.from_email, "name": self.from_name },
            "subject": message.subject,
            "content": [
                { "type": "text/plain", "value": message.text },
                { "type": "text/html", "value": message.html },
            ],
        });

        let response = self
            .client
            .post(SENDGRID_URL)
            .bearer_auth(&self.api_key)
            .json(&payload)
            .send()
            .await
            .map_err(|e| MailError::Transport(e.to_string()))?;

        // SendGrid returns 202 Accepted on success.
        if response.status().is_success() {
            return Ok(());
        }
        let status = response.status().as_u16();
        let body = response.text().await.unwrap_or_default();
        Err(MailError::Provider { status, body })
    }
}
