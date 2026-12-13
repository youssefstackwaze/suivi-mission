//! /api/v1/auth/*: login (public), the current user, password change and logout.

use axum::{extract::State, http::StatusCode};

use crate::{
    auth::AuthUser,
    dto::{
        ChangePasswordInput, LoginInput, LoginResponse, MeDto, ResetPasswordInput, ResetTokenInfo,
        ResetTokenQuery,
    },
    error::AppError,
    extract::{AppJson, AppQuery},
    services,
    state::AppState,
};

/// Public: the only route that works without a token.
pub async fn login(
    State(state): State<AppState>,
    AppJson(input): AppJson<LoginInput>,
) -> Result<AppJson<LoginResponse>, AppError> {
    Ok(AppJson(services::auth::login(&state, input).await?))
}

/// `AuthUser`, not `CurrentUser`: allowed while a password change is pending, so the
/// front can see `must_change_password: true` and show the change form.
pub async fn me(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
) -> Result<AppJson<MeDto>, AppError> {
    Ok(AppJson(services::users::me(&state, &user).await?))
}

/// Returns the updated user (`must_change_password: false`). The token stays valid.
pub async fn change_password(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    AppJson(input): AppJson<ChangePasswordInput>,
) -> Result<AppJson<MeDto>, AppError> {
    Ok(AppJson(
        services::auth::change_password(&state, user, input).await?,
    ))
}

/// Public: validates a reset/activation link so the front can greet the user by name, or show
/// "lien invalide" before the form. Unknown, expired and used tokens all answer 400 the same.
pub async fn check_reset_token(
    State(state): State<AppState>,
    AppQuery(query): AppQuery<ResetTokenQuery>,
) -> Result<AppJson<ResetTokenInfo>, AppError> {
    Ok(AppJson(
        services::password_reset::check(&state, &query.token).await?,
    ))
}

/// Public: sets the password for a valid reset link and consumes it (single-use). 204 on success.
pub async fn reset_password(
    State(state): State<AppState>,
    AppJson(input): AppJson<ResetPasswordInput>,
) -> Result<StatusCode, AppError> {
    services::password_reset::reset(&state, input).await?;
    Ok(StatusCode::NO_CONTENT)
}

/// Symbolic logout. The JWT is stateless (no server-side session, no token store), so there
/// is nothing to invalidate here: the real logout is the client dropping its token
/// (spec.md:289). We still expose the route for a single "end my session" entry point, and so
/// the contract is ready if token revocation is added later. `AuthUser` (not `CurrentUser`) so
/// logging out works even with a pending password change. 204 on success; the extractor
/// returns 401 when the token is missing or invalid.
pub async fn logout(_auth: AuthUser) -> StatusCode {
    StatusCode::NO_CONTENT
}
