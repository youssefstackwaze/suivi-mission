//! Password-reset / activation link flow: GET + POST /auth/reset-password.
//!
//! These tests seed tokens directly through the repo (the API that mints them is covered in
//! `users.rs`). They target a fixture user but never change it, and they clean up their
//! tokens, so the suite also runs against a seeded MongoDB (`TEST_REPO=mongo`).

mod common;

use axum::http::{Method, StatusCode};
use chrono::{DateTime, Duration, Utc};
use common::*;
use serde_json::json;
use ticket_api::{models::PasswordResetToken, password::hash_reset_token};
use uuid::Uuid;

/// A unique 64-char token value, so re-runs never collide on the unique `token_hash` index.
fn unique_raw_token() -> String {
    format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple())
}

/// Inserts a token for the given user with the given expiry, and returns the raw value.
async fn seed_token(app: &TestApp, user_id: Uuid, expires_at: DateTime<Utc>) -> String {
    let raw = unique_raw_token();
    let now = Utc::now();
    let token = PasswordResetToken {
        id: Uuid::new_v4(),
        user_id,
        token_hash: hash_reset_token(&raw),
        expires_at,
        created_at: now,
        used_at: None,
    };
    app.state.password_resets.insert(&token).await.unwrap();
    raw
}

async fn cleanup_tokens(app: &TestApp, user_id: Uuid) {
    app.state
        .password_resets
        .invalidate_for_user(user_id)
        .await
        .unwrap();
}

#[tokio::test]
async fn unknown_token_is_rejected() {
    let app = TestApp::new().await;

    let (status, _) = app
        .send_token(
            Method::GET,
            "/api/v1/auth/reset-password?token=deadbeef",
            None,
            None,
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, _) = app
        .send_token(
            Method::POST,
            "/api/v1/auth/reset-password",
            None,
            Some(json!({ "token": "deadbeef", "new_password": "NouveauPass123" })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn valid_token_greets_the_user() {
    let app = TestApp::new().await;
    let user_id = Uuid::parse_str(JULIEN_AGENT_T1).unwrap();
    let raw = seed_token(&app, user_id, Utc::now() + Duration::hours(1)).await;

    let (status, body) = app
        .send_token(
            Method::GET,
            &format!("/api/v1/auth/reset-password?token={raw}"),
            None,
            None,
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["first_name"], "Julien");

    cleanup_tokens(&app, user_id).await;
}

#[tokio::test]
async fn expired_token_is_rejected() {
    let app = TestApp::new().await;
    let user_id = Uuid::parse_str(JULIEN_AGENT_T1).unwrap();
    let raw = seed_token(&app, user_id, Utc::now() - Duration::hours(1)).await;

    let (status, _) = app
        .send_token(
            Method::GET,
            &format!("/api/v1/auth/reset-password?token={raw}"),
            None,
            None,
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, _) = app
        .send_token(
            Method::POST,
            "/api/v1/auth/reset-password",
            None,
            Some(json!({ "token": raw, "new_password": "NouveauPass123" })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    cleanup_tokens(&app, user_id).await;
}

#[tokio::test]
async fn too_short_password_is_rejected() {
    let app = TestApp::new().await;
    let user_id = Uuid::parse_str(JULIEN_AGENT_T1).unwrap();
    let raw = seed_token(&app, user_id, Utc::now() + Duration::hours(1)).await;

    // Validation fails before the user is touched, so the fixture stays unchanged.
    let (status, _) = app
        .send_token(
            Method::POST,
            "/api/v1/auth/reset-password",
            None,
            Some(json!({ "token": raw, "new_password": "court" })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    cleanup_tokens(&app, user_id).await;
}
