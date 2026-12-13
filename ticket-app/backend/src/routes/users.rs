//! /api/v1/users: admin-only account management. For now, creating a member.

use axum::{extract::State, http::StatusCode};

use crate::{
    auth::AdminUser,
    dto::{CreateUserInput, CreateUserResponse},
    error::AppError,
    extract::AppJson,
    services,
    state::AppState,
};

/// 201 Created: creates a user in the admin's own team with a one-time temporary password.
/// `AdminUser` enforces role admin (403 otherwise) and that the admin's own password is set.
pub async fn create(
    State(state): State<AppState>,
    AdminUser(admin): AdminUser,
    AppJson(input): AppJson<CreateUserInput>,
) -> Result<(StatusCode, AppJson<CreateUserResponse>), AppError> {
    let resp = services::users::create(&state, &admin, input).await?;
    Ok((StatusCode::CREATED, AppJson(resp)))
}
