//! HTTP layer: URL -> handler. Handlers are thin: extract, call a service, return JSON.

mod auth;
mod business_roles;
mod dashboard;
mod dev;
mod me;
mod teams;
mod tickets;
mod users;

use axum::{
    routing::{get, patch, post},
    Json, Router,
};
use serde_json::{json, Value};

use crate::state::AppState;

pub fn api_router() -> Router<AppState> {
    Router::new()
        .route("/health", get(health))
        .route("/auth/login", post(auth::login))
        .route("/auth/me", get(auth::me))
        .route("/auth/change-password", post(auth::change_password))
        .route(
            "/auth/reset-password",
            get(auth::check_reset_token).post(auth::reset_password),
        )
        .route("/auth/logout", post(auth::logout))
        .route("/users", post(users::create))
        .route(
            "/business-roles",
            get(business_roles::list).post(business_roles::create),
        )
        .route(
            "/business-roles/{id}",
            patch(business_roles::update).delete(business_roles::delete),
        )
        .route("/me", get(me::me))
        .route("/tickets", get(tickets::list).post(tickets::create))
        .route(
            "/tickets/{id}",
            get(tickets::get_one)
                .patch(tickets::update)
                .delete(tickets::delete),
        )
        .route("/teams/{id}", get(teams::get_one))
        .route("/teams/{id}/members", get(teams::members))
        .route("/dashboard/stats", get(dashboard::stats))
        .route("/dev/users", get(dev::users))
}

async fn health() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}
