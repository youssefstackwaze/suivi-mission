//! The per-team "rôle métier" catalogue (CRUD). Only a team's own admin may change it; any
//! member may list their team's roles (the member-creation dropdown reads this).
//!
//! A role name is unique within a team, case-insensitive. Deleting a role does NOT touch
//! existing members: `user.business_role` is a plain string copy (decision D11, updated).

use chrono::Utc;
use uuid::Uuid;

use crate::{
    dto::{BusinessRoleDto, BusinessRoleInput},
    error::AppError,
    models::{BusinessRole, User},
    permissions,
    repo::RepoError,
    state::AppState,
};

const NAME_MAX: usize = 60;

fn clean_name(raw: &str) -> Result<String, AppError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AppError::BadRequest(
            "le nom du rôle est obligatoire".into(),
        ));
    }
    if trimmed.chars().count() > NAME_MAX {
        return Err(AppError::BadRequest(format!(
            "le nom du rôle ne doit pas dépasser {NAME_MAX} caractères"
        )));
    }
    Ok(trimmed.to_string())
}

/// RepoError::Duplicate means a role with this name already exists in the team.
fn map_insert_err(err: RepoError) -> AppError {
    match err {
        RepoError::Duplicate => AppError::Conflict("ce rôle métier existe déjà".into()),
        other => other.into(),
    }
}

/// The team's catalogue, sorted by name. Open to any member of the team.
pub async fn list(state: &AppState, team_id: Uuid) -> Result<Vec<BusinessRoleDto>, AppError> {
    let roles = state.business_roles.list_by_team(team_id).await?;
    Ok(roles.iter().map(BusinessRoleDto::from).collect())
}

pub async fn create(
    state: &AppState,
    admin: &User,
    input: BusinessRoleInput,
) -> Result<BusinessRoleDto, AppError> {
    let name = clean_name(&input.name)?;
    let now = Utc::now();
    let role = BusinessRole {
        id: Uuid::new_v4(),
        team_id: admin.team_id, // the role joins the admin's own team
        name,
        created_at: now,
        updated_at: now,
    };
    state
        .business_roles
        .insert(&role)
        .await
        .map_err(map_insert_err)?;
    Ok(BusinessRoleDto::from(&role))
}

pub async fn update(
    state: &AppState,
    admin: &User,
    id: Uuid,
    input: BusinessRoleInput,
) -> Result<BusinessRoleDto, AppError> {
    let name = clean_name(&input.name)?;
    let mut role = owned_role(state, admin, id).await?;
    role.name = name;
    role.updated_at = Utc::now();
    match state
        .business_roles
        .update(&role)
        .await
        .map_err(map_insert_err)?
    {
        true => Ok(BusinessRoleDto::from(&role)),
        false => Err(AppError::NotFound), // deleted between the read and the write
    }
}

pub async fn delete(state: &AppState, admin: &User, id: Uuid) -> Result<(), AppError> {
    let role = owned_role(state, admin, id).await?;
    if !state.business_roles.delete(role.id).await? {
        return Err(AppError::NotFound);
    }
    Ok(())
}

/// Loads a role and checks it belongs to the admin's team. A role of another team (or none)
/// answers 404, so the catalogue can't be probed across teams (same rule as tickets, D8/D16).
async fn owned_role(state: &AppState, admin: &User, id: Uuid) -> Result<BusinessRole, AppError> {
    state
        .business_roles
        .find_by_id(id)
        .await?
        .filter(|r| permissions::can_manage_business_roles(admin, r.team_id))
        .ok_or(AppError::NotFound)
}
