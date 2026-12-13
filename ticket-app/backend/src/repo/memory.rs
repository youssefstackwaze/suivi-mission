//! In-memory repositories backed by the JSON fixtures.
//!
//! Rust notes:
//! - Everything can be written (tickets, users, and teams for the first admin). Requests
//!   run in parallel on several threads, so each `Vec` sits behind a
//!   `tokio::sync::RwLock`: many readers at once, OR one writer alone. `.read().await` / `.write().await` return a guard; the lock is
//!   released when the guard goes out of scope (end of the block).
//! - Methods take `&self` (a shared borrow) even for writes: the lock provides the
//!   mutability inside ("interior mutability"), so the repo itself stays shareable.
//! - Writes live only as long as the process: restart = back to the fixtures.

use std::collections::BTreeMap;
use std::path::Path;

use async_trait::async_trait;
use chrono::{DateTime, Utc};
use serde::de::DeserializeOwned;
use tokio::sync::RwLock;
use uuid::Uuid;

use super::{
    BusinessRoleRepo, PageRequest, PasswordResetRepo, RepoError, RepoResult, SortField, SortOrder,
    TeamRepo, TicketFilter, TicketRepo, TicketStatsRaw, UserRepo,
};
use crate::models::{BusinessRole, PasswordResetToken, Team, Ticket, User};

/// Reads and parses one fixture file. Generic over `T`, so the same function
/// loads teams, users and tickets.
fn load_json<T: DeserializeOwned>(dir: &Path, file: &str) -> Result<Vec<T>, RepoError> {
    let path = dir.join(file);
    let raw = std::fs::read_to_string(&path)
        .map_err(|e| RepoError::Backend(format!("cannot read {}: {e}", path.display())))?;
    serde_json::from_str(&raw)
        .map_err(|e| RepoError::Backend(format!("invalid JSON in {}: {e}", path.display())))
}

pub struct MemoryTeamRepo {
    teams: RwLock<Vec<Team>>,
}

pub struct MemoryUserRepo {
    users: RwLock<Vec<User>>,
}

pub struct MemoryTicketRepo {
    tickets: RwLock<Vec<Ticket>>,
}

pub struct MemoryBusinessRoleRepo {
    roles: RwLock<Vec<BusinessRole>>,
}

/// Password-reset tokens are not loaded from fixtures: they only ever exist at runtime.
pub struct MemoryPasswordResetRepo {
    tokens: RwLock<Vec<PasswordResetToken>>,
}

impl MemoryPasswordResetRepo {
    pub fn new() -> Self {
        Self {
            tokens: RwLock::new(Vec::new()),
        }
    }
}

impl Default for MemoryPasswordResetRepo {
    fn default() -> Self {
        Self::new()
    }
}

/// Raw content of the fixture files. Also used by the `seed` command
/// to fill MongoDB with the same data.
pub struct Fixtures {
    pub teams: Vec<Team>,
    pub users: Vec<User>,
    pub tickets: Vec<Ticket>,
    pub business_roles: Vec<BusinessRole>,
}

pub fn read_fixtures(dir: &Path) -> Result<Fixtures, RepoError> {
    Ok(Fixtures {
        teams: load_json(dir, "teams.json")?,
        users: load_json(dir, "users.json")?,
        tickets: load_json(dir, "tickets.json")?,
        business_roles: load_json(dir, "business_roles.json")?,
    })
}

/// Loads the fixture files into in-memory repositories.
pub fn load_fixtures(
    dir: &Path,
) -> Result<
    (
        MemoryTeamRepo,
        MemoryUserRepo,
        MemoryTicketRepo,
        MemoryBusinessRoleRepo,
    ),
    RepoError,
> {
    let f = read_fixtures(dir)?;
    Ok((
        MemoryTeamRepo {
            teams: RwLock::new(f.teams),
        },
        MemoryUserRepo {
            users: RwLock::new(f.users),
        },
        MemoryTicketRepo {
            tickets: RwLock::new(f.tickets),
        },
        MemoryBusinessRoleRepo {
            roles: RwLock::new(f.business_roles),
        },
    ))
}

#[async_trait]
impl TeamRepo for MemoryTeamRepo {
    async fn find_by_id(&self, id: Uuid) -> RepoResult<Option<Team>> {
        // `.cloned()` turns Option<&Team> into Option<Team>: the caller gets its own copy
        // instead of a reference tied to the lock guard's lifetime.
        let teams = self.teams.read().await;
        let found = teams.iter().find(|t| t.id == id).cloned();
        Ok(found)
    }

    async fn list_all(&self) -> RepoResult<Vec<Team>> {
        Ok(self.teams.read().await.clone())
    }

    async fn insert(&self, team: &Team) -> RepoResult<()> {
        self.teams.write().await.push(team.clone());
        Ok(())
    }
}

/// Users that aren't soft-deleted. Takes the slice behind the lock guard: the returned
/// iterator borrows from it, so it can't outlive the guard (the compiler checks that).
fn alive_users(users: &[User]) -> impl Iterator<Item = &User> {
    users.iter().filter(|u| u.deleted_at.is_none())
}

/// Same rule as Mongo's unique index on `email` (which also counts soft-deleted users).
fn email_taken(users: &[User], email: &str, except_id: Uuid) -> bool {
    users.iter().any(|u| u.email == email && u.id != except_id)
}

#[async_trait]
impl UserRepo for MemoryUserRepo {
    async fn find_by_id(&self, id: Uuid) -> RepoResult<Option<User>> {
        let users = self.users.read().await;
        let found = alive_users(&users).find(|u| u.id == id).cloned();
        Ok(found)
    }

    async fn find_by_ids(&self, ids: &[Uuid]) -> RepoResult<Vec<User>> {
        let users = self.users.read().await;
        let found = alive_users(&users)
            .filter(|u| ids.contains(&u.id))
            .cloned()
            .collect();
        Ok(found)
    }

    async fn list_by_team(&self, team_id: Uuid) -> RepoResult<Vec<User>> {
        let users = self.users.read().await;
        let found = alive_users(&users)
            .filter(|u| u.team_id == team_id)
            .cloned()
            .collect();
        Ok(found)
    }

    async fn list_all(&self) -> RepoResult<Vec<User>> {
        let users = self.users.read().await;
        let found = alive_users(&users).cloned().collect();
        Ok(found)
    }

    async fn find_by_email(&self, email: &str) -> RepoResult<Option<User>> {
        let users = self.users.read().await;
        let found = alive_users(&users).find(|u| u.email == email).cloned();
        Ok(found)
    }

    async fn insert(&self, user: &User) -> RepoResult<()> {
        // One write guard for the check AND the push, so two concurrent inserts
        // can't both pass the check.
        let mut users = self.users.write().await;
        if email_taken(&users, &user.email, user.id) {
            return Err(RepoError::Duplicate);
        }
        users.push(user.clone());
        Ok(())
    }

    async fn update(&self, user: &User) -> RepoResult<bool> {
        let mut users = self.users.write().await;
        if email_taken(&users, &user.email, user.id) {
            return Err(RepoError::Duplicate);
        }
        match users.iter_mut().find(|u| u.id == user.id) {
            Some(slot) => {
                *slot = user.clone();
                Ok(true)
            }
            None => Ok(false),
        }
    }
}

fn alive_tickets(tickets: &[Ticket]) -> impl Iterator<Item = &Ticket> {
    tickets.iter().filter(|t| t.deleted_at.is_none())
}

fn matches(t: &Ticket, f: &TicketFilter, q_lower: Option<&str>) -> bool {
    // `is_none_or`: "no filter set, or the filter matches".
    f.team_id.is_none_or(|id| t.team_id == id)
        && f.status.is_none_or(|s| t.status == s)
        && f.priority.is_none_or(|p| t.priority == p)
        && f.service.is_none_or(|s| t.service == s)
        && f.creator_id.is_none_or(|id| t.creator_id == id)
        && q_lower.is_none_or(|q| {
            t.title.to_lowercase().contains(q) || t.description.to_lowercase().contains(q)
        })
}

/// Counts occurrences of a key and returns them sorted by key.
/// BTreeMap keeps keys ordered, which gives deterministic output.
fn count_by<K: Ord + Clone>(items: &[&Ticket], key: impl Fn(&Ticket) -> K) -> Vec<(K, u64)> {
    let mut map: BTreeMap<K, u64> = BTreeMap::new();
    for t in items {
        *map.entry(key(t)).or_insert(0) += 1;
    }
    map.into_iter().collect()
}

#[async_trait]
impl TicketRepo for MemoryTicketRepo {
    async fn find_by_id(&self, id: Uuid) -> RepoResult<Option<Ticket>> {
        let tickets = self.tickets.read().await;
        // Bound to a local so the iterator (which borrows `tickets`) is dropped
        // before the guard; returning the expression directly upsets the borrow checker.
        let found = alive_tickets(&tickets).find(|t| t.id == id).cloned();
        Ok(found)
    }

    async fn search(
        &self,
        filter: &TicketFilter,
        page: PageRequest,
    ) -> RepoResult<(Vec<Ticket>, u64)> {
        let q_lower = filter
            .q
            .as_deref()
            .map(str::trim)
            .filter(|q| !q.is_empty())
            .map(str::to_lowercase);

        let tickets = self.tickets.read().await;
        // Collect references first (cheap), sort them, then clone only the page we return.
        let mut found: Vec<&Ticket> = alive_tickets(&tickets)
            .filter(|t| matches(t, filter, q_lower.as_deref()))
            .collect();

        found.sort_by(|a, b| {
            let ord = match filter.sort {
                SortField::CreatedAt => a.created_at.cmp(&b.created_at),
                SortField::UpdatedAt => a.updated_at.cmp(&b.updated_at),
                SortField::Priority => a.priority.cmp(&b.priority),
                SortField::Status => a.status.cmp(&b.status),
                SortField::Title => a.title.to_lowercase().cmp(&b.title.to_lowercase()),
            }
            // Tie-breaker so pagination is stable.
            .then_with(|| a.id.cmp(&b.id));
            match filter.order {
                SortOrder::Asc => ord,
                SortOrder::Desc => ord.reverse(),
            }
        });

        let total = found.len() as u64;
        let skip = ((page.page - 1) * page.page_size) as usize;
        let items = found
            .into_iter()
            .skip(skip)
            .take(page.page_size as usize)
            .cloned()
            .collect();
        Ok((items, total))
    }

    async fn stats(&self) -> RepoResult<TicketStatsRaw> {
        let tickets = self.tickets.read().await;
        let alive: Vec<&Ticket> = alive_tickets(&tickets).collect();
        Ok(TicketStatsRaw {
            total: alive.len() as u64,
            by_status: count_by(&alive, |t| t.status),
            by_priority: count_by(&alive, |t| t.priority),
            by_service: count_by(&alive, |t| t.service),
            by_team: count_by(&alive, |t| t.team_id),
            by_creator: count_by(&alive, |t| t.creator_id),
            created_by_month: count_by(&alive, |t| t.created_at.format("%Y-%m").to_string()),
        })
    }

    async fn insert(&self, ticket: &Ticket) -> RepoResult<()> {
        self.tickets.write().await.push(ticket.clone());
        Ok(())
    }

    async fn update(&self, ticket: &Ticket) -> RepoResult<bool> {
        let mut tickets = self.tickets.write().await;
        // `iter_mut().find(...)` gives a mutable reference into the Vec;
        // `*slot = ...` overwrites the element in place.
        match tickets.iter_mut().find(|t| t.id == ticket.id) {
            Some(slot) => {
                *slot = ticket.clone();
                Ok(true)
            }
            None => Ok(false),
        }
    }
}

/// Case-insensitive name clash within a team (mirrors Mongo's unique index on name_lower).
fn br_name_taken(roles: &[BusinessRole], team_id: Uuid, name: &str, except_id: Uuid) -> bool {
    let lower = name.to_lowercase();
    roles
        .iter()
        .any(|r| r.team_id == team_id && r.id != except_id && r.name.to_lowercase() == lower)
}

#[async_trait]
impl BusinessRoleRepo for MemoryBusinessRoleRepo {
    async fn list_by_team(&self, team_id: Uuid) -> RepoResult<Vec<BusinessRole>> {
        let roles = self.roles.read().await;
        let mut found: Vec<BusinessRole> = roles
            .iter()
            .filter(|r| r.team_id == team_id)
            .cloned()
            .collect();
        found.sort_by_key(|r| r.name.to_lowercase());
        Ok(found)
    }

    async fn find_by_id(&self, id: Uuid) -> RepoResult<Option<BusinessRole>> {
        let roles = self.roles.read().await;
        Ok(roles.iter().find(|r| r.id == id).cloned())
    }

    async fn insert(&self, role: &BusinessRole) -> RepoResult<()> {
        // One write guard for the check AND the push, so concurrent inserts can't both pass.
        let mut roles = self.roles.write().await;
        if br_name_taken(&roles, role.team_id, &role.name, role.id) {
            return Err(RepoError::Duplicate);
        }
        roles.push(role.clone());
        Ok(())
    }

    async fn update(&self, role: &BusinessRole) -> RepoResult<bool> {
        let mut roles = self.roles.write().await;
        if br_name_taken(&roles, role.team_id, &role.name, role.id) {
            return Err(RepoError::Duplicate);
        }
        match roles.iter_mut().find(|r| r.id == role.id) {
            Some(slot) => {
                *slot = role.clone();
                Ok(true)
            }
            None => Ok(false),
        }
    }

    async fn delete(&self, id: Uuid) -> RepoResult<bool> {
        let mut roles = self.roles.write().await;
        let before = roles.len();
        roles.retain(|r| r.id != id);
        Ok(roles.len() != before)
    }
}

#[async_trait]
impl PasswordResetRepo for MemoryPasswordResetRepo {
    async fn insert(&self, token: &PasswordResetToken) -> RepoResult<()> {
        self.tokens.write().await.push(token.clone());
        Ok(())
    }

    async fn find_by_hash(&self, token_hash: &str) -> RepoResult<Option<PasswordResetToken>> {
        let tokens = self.tokens.read().await;
        Ok(tokens.iter().find(|t| t.token_hash == token_hash).cloned())
    }

    async fn mark_used(&self, id: Uuid, used_at: DateTime<Utc>) -> RepoResult<bool> {
        let mut tokens = self.tokens.write().await;
        match tokens.iter_mut().find(|t| t.id == id) {
            Some(slot) => {
                slot.used_at = Some(used_at);
                Ok(true)
            }
            None => Ok(false),
        }
    }

    async fn invalidate_for_user(&self, user_id: Uuid) -> RepoResult<()> {
        // Drop pending tokens for this user; already-used ones can stay (harmless history).
        self.tokens
            .write()
            .await
            .retain(|t| t.user_id != user_id || t.used_at.is_some());
        Ok(())
    }
}
