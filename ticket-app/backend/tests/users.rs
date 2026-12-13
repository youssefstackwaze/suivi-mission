//! Admin creates a team member (POST /users).
//!
//! Each test creates its own user and soft-deletes it at the end, so the suite also runs
//! against a seeded MongoDB (TEST_REPO=mongo) without mutating fixture rows.

mod common;

use axum::http::{Method, StatusCode};
use common::*;
use serde_json::{json, Value};
use uuid::Uuid;

const CLAIRE_EMAIL: &str = "claire.martin@exemple-societe.fr";
const JULIEN_EMAIL: &str = "julien.bernard@exemple-societe.fr";

fn new_member_body(email: &str, role: &str) -> Value {
    json!({
        "email": email,
        "first_name": "Nouveau",
        "last_name": "Membre",
        "business_role": "Testeur",
        "role": role,
    })
}

fn random_email() -> String {
    format!("member-{}@exemple-societe.fr", Uuid::new_v4().simple())
}

async fn admin_token(app: &TestApp) -> String {
    let (status, body) = app.login(CLAIRE_EMAIL, FIXTURE_PASSWORD).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    body["token"].as_str().unwrap().to_string()
}

/// Soft-delete the created member (and drop its reset tokens) so fixtures/Mongo stay stable.
async fn cleanup(app: &TestApp, user_id: &str) {
    let id = Uuid::parse_str(user_id).unwrap();
    app.state
        .password_resets
        .invalidate_for_user(id)
        .await
        .unwrap();
    if let Some(user) = app.state.users.find_by_id(id).await.unwrap() {
        soft_delete(app, user).await;
    }
}

/// The raw token embedded in a `reset_url` (`.../reset-password?token=<raw>`).
fn token_from_reset_url(url: &str) -> String {
    url.split("token=")
        .nth(1)
        .expect("reset_url should carry a token")
        .to_string()
}

#[tokio::test]
async fn admin_creates_member_in_own_team() {
    let app = TestApp::new().await;
    let token = admin_token(&app).await;
    let email = random_email();

    let (status, body) = app
        .send_token(
            Method::POST,
            "/api/v1/users",
            Some(&token),
            Some(new_member_body(&email, "agent")),
        )
        .await;
    assert_eq!(status, StatusCode::CREATED, "{body}");

    assert_eq!(body["user"]["email"], email);
    assert_eq!(body["user"]["role"], "agent");
    assert_eq!(body["user"]["must_change_password"], true);
    assert_eq!(body["user"]["team"]["id"], TEAM_1);

    // No password is returned anymore: the member activates through the emailed link.
    let reset_url = body["reset_url"].as_str().unwrap();
    assert!(reset_url.contains("/reset-password?token="), "{reset_url}");
    assert_eq!(body["email_sent"], false); // NoopMailer in tests
    assert!(body.get("temporary_password").is_none());

    // password_hash must never be exposed.
    let raw = body.to_string();
    assert!(!raw.contains("password_hash") && !raw.contains("$argon2"));

    cleanup(&app, body["user"]["id"].as_str().unwrap()).await;
}

#[tokio::test]
async fn created_member_activates_via_link_then_logs_in() {
    let app = TestApp::new().await;
    let token = admin_token(&app).await;
    let email = random_email();

    let (status, body) = app
        .send_token(
            Method::POST,
            "/api/v1/users",
            Some(&token),
            Some(new_member_body(&email, "agent")),
        )
        .await;
    assert_eq!(status, StatusCode::CREATED, "{body}");
    let user_id = body["user"]["id"].as_str().unwrap().to_string();
    let reset_token = token_from_reset_url(body["reset_url"].as_str().unwrap());

    // Nobody knows a password yet, so the member can't log in.
    let (status, _) = app.login(&email, FIXTURE_PASSWORD).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    // The activation link greets the member (public GET, no auth).
    let (status, info) = app
        .send_token(
            Method::GET,
            &format!("/api/v1/auth/reset-password?token={reset_token}"),
            None,
            None,
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{info}");
    assert_eq!(info["first_name"], "Nouveau");

    // Set the password through the link (public POST).
    let (status, _) = app
        .send_token(
            Method::POST,
            "/api/v1/auth/reset-password",
            None,
            Some(json!({ "token": reset_token, "new_password": "NouveauPass123" })),
        )
        .await;
    assert_eq!(status, StatusCode::NO_CONTENT);

    // Now login works and there is NO forced change: a protected route is immediately OK.
    let (status, login) = app.login(&email, "NouveauPass123").await;
    assert_eq!(status, StatusCode::OK, "{login}");
    assert_eq!(login["user"]["must_change_password"], false);
    let member_token = login["token"].as_str().unwrap().to_string();
    let (status, _) = app
        .send_token(Method::GET, "/api/v1/tickets", Some(&member_token), None)
        .await;
    assert_eq!(status, StatusCode::OK);

    // The link is single-use: replaying it is refused.
    let (status, replay) = app
        .send_token(
            Method::POST,
            "/api/v1/auth/reset-password",
            None,
            Some(json!({ "token": reset_token, "new_password": "EncoreAutre9" })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{replay}");

    cleanup(&app, &user_id).await;
}

#[tokio::test]
async fn agent_cannot_create_a_member() {
    let app = TestApp::new().await;
    let (status, body) = app.login(JULIEN_EMAIL, FIXTURE_PASSWORD).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let token = body["token"].as_str().unwrap();

    let (status, body) = app
        .send_token(
            Method::POST,
            "/api/v1/users",
            Some(token),
            Some(new_member_body(&random_email(), "agent")),
        )
        .await;
    assert_eq!(status, StatusCode::FORBIDDEN, "{body}");
    assert_eq!(body["error"]["code"], "forbidden");
}

#[tokio::test]
async fn duplicate_email_is_409() {
    let app = TestApp::new().await;
    let token = admin_token(&app).await;
    let email = random_email();

    let (status, first) = app
        .send_token(
            Method::POST,
            "/api/v1/users",
            Some(&token),
            Some(new_member_body(&email, "agent")),
        )
        .await;
    assert_eq!(status, StatusCode::CREATED, "{first}");

    let (status, body) = app
        .send_token(
            Method::POST,
            "/api/v1/users",
            Some(&token),
            Some(new_member_body(&email, "agent")),
        )
        .await;
    assert_eq!(status, StatusCode::CONFLICT, "{body}");
    assert_eq!(body["error"]["code"], "conflict");

    cleanup(&app, first["user"]["id"].as_str().unwrap()).await;
}
