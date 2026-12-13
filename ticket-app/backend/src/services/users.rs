use std::collections::HashMap;

use chrono::Utc;
use uuid::Uuid;

use crate::{
    dto::{CreateUserInput, CreateUserResponse, MeDto, MePermissions, UserDto},
    error::AppError,
    models::{normalize_email, User},
    password, permissions,
    services::password_reset,
    state::AppState,
};

pub async fn me(state: &AppState, me: &User) -> Result<MeDto, AppError> {
    let team = state
        .teams
        .find_by_id(me.team_id)
        .await?
        .ok_or_else(|| AppError::Internal(format!("team {} missing", me.team_id)))?;
    Ok(MeDto {
        user: UserDto::new(me, &team),
        permissions: MePermissions {
            can_manage_team: permissions::can_manage_team(me, me.team_id),
        },
    })
}

/// DEV ONLY: lists every user for the front-end user switcher. Removed with real auth.
pub async fn list_for_dev(state: &AppState) -> Result<Vec<UserDto>, AppError> {
    let teams: HashMap<_, _> = state
        .teams
        .list_all()
        .await?
        .into_iter()
        .map(|t| (t.id, t))
        .collect();
    let mut users = state.users.list_all().await?;
    users.sort_by(|a, b| {
        let ta = teams.get(&a.team_id).map(|t| t.name.as_str());
        let tb = teams.get(&b.team_id).map(|t| t.name.as_str());
        ta.cmp(&tb).then(a.last_name.cmp(&b.last_name))
    });
    Ok(users
        .iter()
        .filter_map(|u| teams.get(&u.team_id).map(|t| UserDto::new(u, t)))
        .collect())
}

/// Admin creates a member of their OWN team (D19). Returns the new user plus a one-time
/// temporary password; the account must change it on first login (`must_change_password`).
/// Authorization is the handler's `AdminUser` extractor (role admin + own password changed).
pub async fn create(
    state: &AppState,
    admin: &User,
    input: CreateUserInput,
) -> Result<CreateUserResponse, AppError> {
    let email = normalize_email(&input.email);
    if !email.contains('@') {
        return Err(AppError::BadRequest("email invalide".into()));
    }
    let first_name = required_text("le prénom", &input.first_name, 100)?;
    let last_name = required_text("le nom", &input.last_name, 100)?;
    let business_role = required_text("le rôle métier", &input.business_role, 100)?;

    // The member sets their own password through the emailed link, so no password is ever
    // returned here. The account still needs a valid hash meanwhile: hash a random,
    // never-exposed value, so nobody can log in until the link is used.
    // `*_async`: hashing is slow CPU work, kept off the Tokio worker thread.
    let placeholder_password = password::generate_temporary_password();
    let password_hash = password::hash_password_async(placeholder_password).await?;

    let now = Utc::now();
    let user = User {
        id: Uuid::new_v4(),
        team_id: admin.team_id, // D19: the new user joins the admin's team.
        first_name,
        last_name,
        email,
        business_role,
        role: input.role,
        password_hash,
        must_change_password: true, // forced change on first login
        is_active: true,
        created_at: now,
        updated_at: now,
        deleted_at: None,
    };

    // `insert` returns RepoError::Duplicate on a taken email -> 409 via From<RepoError>.
    state.users.insert(&user).await?;

    let team = state
        .teams
        .find_by_id(admin.team_id)
        .await?
        .ok_or_else(|| AppError::Internal(format!("team {} missing", admin.team_id)))?;

    // Issue a one-time activation link and email it. Best-effort: the account exists even if
    // the email fails, and the admin gets the link back as a fallback.
    let raw_token = password_reset::issue(state, user.id).await?;
    let reset_url = password_reset::reset_url(&state.base_url, &raw_token);
    let email_sent = password_reset::send_welcome(state, &user, &reset_url).await;

    Ok(CreateUserResponse {
        user: UserDto::new(&user, &team),
        reset_url,
        email_sent,
    })
}

/// Trims, rejects empty, enforces a max character count. Mirrors `clean_text` in
/// `services/tickets.rs` (text validation is per-service in this codebase).
fn required_text(field: &str, value: &str, max: usize) -> Result<String, AppError> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(AppError::BadRequest(format!("{field} est obligatoire")));
    }
    if trimmed.chars().count() > max {
        return Err(AppError::BadRequest(format!(
            "{field} ne doit pas dépasser {max} caractères"
        )));
    }
    Ok(trimmed.to_string())
}
