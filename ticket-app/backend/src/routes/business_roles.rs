//! /api/v1/business-roles: the per-team "rôle métier" catalogue.
//! List is open to any member of the team; create/update/delete are admin-only.

use axum::{
    extract::{Path, State},
    http::StatusCode,
};
use uuid::Uuid;

use crate::{
    auth::{AdminUser, CurrentUser},
    dto::{BusinessRoleDto, BusinessRoleInput},
    error::AppError,
    extract::AppJson,
    services,
    state::AppState,
};

/// Lists the caller's own team's roles (used by the member-creation dropdown).
pub async fn list(
    State(state): State<AppState>,
    CurrentUser(user): CurrentUser,
) -> Result<AppJson<Vec<BusinessRoleDto>>, AppError> {
    Ok(AppJson(
        services::business_roles::list(&state, user.team_id).await?,
    ))
}

pub async fn create(
    State(state): State<AppState>,
    AdminUser(admin): AdminUser,
    AppJson(input): AppJson<BusinessRoleInput>,
) -> Result<(StatusCode, AppJson<BusinessRoleDto>), AppError> {
    let dto = services::business_roles::create(&state, &admin, input).await?;
    Ok((StatusCode::CREATED, AppJson(dto)))
}

pub async fn update(
    State(state): State<AppState>,
    AdminUser(admin): AdminUser,
    Path(id): Path<Uuid>,
    AppJson(input): AppJson<BusinessRoleInput>,
) -> Result<AppJson<BusinessRoleDto>, AppError> {
    Ok(AppJson(
        services::business_roles::update(&state, &admin, id, input).await?,
    ))
}

pub async fn delete(
    State(state): State<AppState>,
    AdminUser(admin): AdminUser,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    services::business_roles::delete(&state, &admin, id).await?;
    Ok(StatusCode::NO_CONTENT)
}
