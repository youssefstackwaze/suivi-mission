//! Sliding session: an aging token is refreshed on a successful authenticated response, so an
//! active session never expires. A fresh token (or no token) is left alone.

mod common;

use axum::http::StatusCode;
use chrono::{Duration, Utc};
use common::*;
use ticket_api::{jwt::REFRESH_AFTER_HOURS, models::Role};
use uuid::Uuid;

#[tokio::test]
async fn aging_token_is_refreshed() {
    let app = TestApp::new().await;
    let id = Uuid::parse_str(CLAIRE_ADMIN_T1).unwrap();

    // A still-valid token, but past the refresh threshold.
    let issued = Utc::now() - Duration::hours(REFRESH_AFTER_HOURS + 1);
    let (old, _) = app.state.jwt.issue_at(id, Role::Admin, issued).unwrap();

    let (status, headers) = app.get_with_token_headers("/api/v1/auth/me", &old).await;
    assert_eq!(status, StatusCode::OK);

    let refreshed = headers
        .get("x-refreshed-token")
        .expect("an aging token should be refreshed")
        .to_str()
        .unwrap();
    assert_ne!(refreshed, old, "a new token is issued");
    assert!(
        app.state.jwt.verify(refreshed).is_ok(),
        "the new token is valid"
    );
}

#[tokio::test]
async fn fresh_token_is_left_alone() {
    let app = TestApp::new().await;
    let id = Uuid::parse_str(CLAIRE_ADMIN_T1).unwrap();
    let (fresh, _) = app.state.jwt.issue(id, Role::Admin).unwrap();

    let (status, headers) = app.get_with_token_headers("/api/v1/auth/me", &fresh).await;
    assert_eq!(status, StatusCode::OK);
    assert!(headers.get("x-refreshed-token").is_none());
}

#[tokio::test]
async fn failed_auth_is_not_refreshed() {
    let app = TestApp::new().await;
    let id = Uuid::parse_str(THOMAS_INACTIVE_T1).unwrap(); // deactivated user (D10)

    // Crypto-valid and aging, but the user is deactivated: the request 401s, no refresh.
    let issued = Utc::now() - Duration::hours(REFRESH_AFTER_HOURS + 1);
    let (token, _) = app.state.jwt.issue_at(id, Role::Agent, issued).unwrap();

    let (status, headers) = app.get_with_token_headers("/api/v1/auth/me", &token).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert!(headers.get("x-refreshed-token").is_none());
}
