//! Library crate: everything except `main`. Integration tests in `tests/` import
//! `build_app` from here to run requests without opening a real port.

pub mod auth;
pub mod bootstrap;
pub mod dto;
pub mod error;
pub mod extract;
pub mod jwt;
pub mod mailer;
pub mod models;
pub mod password;
pub mod permissions;
pub mod repo;
pub mod routes;
pub mod services;
pub mod state;

use axum::{http::HeaderName, middleware, Router};
use tower_http::{cors::CorsLayer, trace::TraceLayer};

use crate::state::AppState;

pub fn build_app(state: AppState) -> Router {
    Router::new()
        .nest("/api/v1", routes::api_router())
        // Sliding session: hand back a refreshed token on an aging one (see auth::sliding_session).
        .layer(middleware::from_fn_with_state(
            state.clone(),
            auth::sliding_session,
        ))
        // Permissive CORS is fine in dev; the Vite proxy makes it mostly unnecessary anyway.
        // Expose the refreshed-token header so browser JS can read it when cross-origin.
        .layer(
            CorsLayer::permissive()
                .expose_headers([HeaderName::from_static(auth::REFRESHED_TOKEN_HEADER)]),
        )
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
