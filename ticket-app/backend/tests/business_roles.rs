//! Per-team "rôle métier" catalogue: GET/POST /business-roles, PATCH/DELETE /business-roles/{id}.
//!
//! Tests create their own roles and delete them at the end (and the cross-team cases only ever
//! get 404, which mutates nothing), so the suite also runs against a seeded MongoDB.

mod common;

use axum::http::{Method, StatusCode};
use common::*;
use serde_json::{json, Value};
use uuid::Uuid;

/// A fixture role of Équipe Lyon (team 2), used to check cross-team isolation.
const T2_ROLE_ID: &str = "40000000-0000-4000-8000-000000000011";

fn unique_name() -> String {
    format!("Rôle {}", Uuid::new_v4().simple())
}

async fn create_role(app: &TestApp, token: &str, name: &str) -> (StatusCode, Value) {
    app.send_token(
        Method::POST,
        "/api/v1/business-roles",
        Some(token),
        Some(json!({ "name": name })),
    )
    .await
}

async fn list_roles(app: &TestApp, token: &str) -> Vec<Value> {
    let (status, body) = app
        .send_token(Method::GET, "/api/v1/business-roles", Some(token), None)
        .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    body.as_array().cloned().unwrap_or_default()
}

async fn delete_role(app: &TestApp, token: &str, id: &str) -> StatusCode {
    app.send_token(
        Method::DELETE,
        &format!("/api/v1/business-roles/{id}"),
        Some(token),
        None,
    )
    .await
    .0
}

#[tokio::test]
async fn admin_lists_own_team_catalogue() {
    let app = TestApp::new().await;
    let token = app.token_for(CLAIRE_ADMIN_T1).await;
    let names: Vec<String> = list_roles(&app, &token)
        .await
        .iter()
        .map(|r| r["name"].as_str().unwrap().to_string())
        .collect();
    assert!(names.contains(&"Manager".to_string()), "{names:?}");
    assert!(names.contains(&"RH".to_string()), "{names:?}");
}

#[tokio::test]
async fn admin_creates_then_deletes_a_role() {
    let app = TestApp::new().await;
    let token = app.token_for(CLAIRE_ADMIN_T1).await;
    let name = unique_name();

    let (status, body) = create_role(&app, &token, &name).await;
    assert_eq!(status, StatusCode::CREATED, "{body}");
    let id = body["id"].as_str().unwrap().to_string();
    assert_eq!(body["name"], name);

    // It shows up in the team's list.
    assert!(list_roles(&app, &token).await.iter().any(|r| r["id"] == id));

    // Delete it, and it's gone.
    assert_eq!(delete_role(&app, &token, &id).await, StatusCode::NO_CONTENT);
    assert!(!list_roles(&app, &token).await.iter().any(|r| r["id"] == id));
}

#[tokio::test]
async fn duplicate_name_is_conflict_case_insensitive() {
    let app = TestApp::new().await;
    let token = app.token_for(CLAIRE_ADMIN_T1).await;
    let name = unique_name();

    let (status, body) = create_role(&app, &token, &name).await;
    assert_eq!(status, StatusCode::CREATED, "{body}");
    let id = body["id"].as_str().unwrap().to_string();

    let (status, dup) = create_role(&app, &token, &name.to_uppercase()).await;
    assert_eq!(status, StatusCode::CONFLICT, "{dup}");
    assert_eq!(dup["error"]["code"], "conflict");

    delete_role(&app, &token, &id).await;
}

#[tokio::test]
async fn admin_renames_a_role() {
    let app = TestApp::new().await;
    let token = app.token_for(CLAIRE_ADMIN_T1).await;

    let (_, body) = create_role(&app, &token, &unique_name()).await;
    let id = body["id"].as_str().unwrap().to_string();
    let new_name = unique_name();

    let (status, renamed) = app
        .send_token(
            Method::PATCH,
            &format!("/api/v1/business-roles/{id}"),
            Some(&token),
            Some(json!({ "name": new_name })),
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{renamed}");
    assert_eq!(renamed["name"], new_name);

    delete_role(&app, &token, &id).await;
}

#[tokio::test]
async fn empty_name_is_rejected() {
    let app = TestApp::new().await;
    let token = app.token_for(CLAIRE_ADMIN_T1).await;
    let (status, _) = create_role(&app, &token, "   ").await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn agent_cannot_write_but_can_read() {
    let app = TestApp::new().await;
    let agent = app.token_for(JULIEN_AGENT_T1).await;

    // Reading is allowed.
    let (status, _) = app
        .send_token(Method::GET, "/api/v1/business-roles", Some(&agent), None)
        .await;
    assert_eq!(status, StatusCode::OK);

    // Writing is not.
    let (status, body) = create_role(&app, &agent, &unique_name()).await;
    assert_eq!(status, StatusCode::FORBIDDEN, "{body}");
    assert_eq!(body["error"]["code"], "forbidden");
}

#[tokio::test]
async fn admin_cannot_touch_another_teams_role() {
    let app = TestApp::new().await;
    let token = app.token_for(CLAIRE_ADMIN_T1).await; // team 1 admin

    // A role of team 2 is invisible: 404 (not 403), same as cross-team tickets (D8).
    assert_eq!(
        delete_role(&app, &token, T2_ROLE_ID).await,
        StatusCode::NOT_FOUND
    );

    let (status, _) = app
        .send_token(
            Method::PATCH,
            &format!("/api/v1/business-roles/{T2_ROLE_ID}"),
            Some(&token),
            Some(json!({ "name": "Piraté" })),
        )
        .await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}
