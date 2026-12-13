//! Business logic: permission checks + assembling DTOs from repositories.
//! Handlers stay thin (parse request -> call service -> return JSON).

pub mod auth;
pub mod business_roles;
pub mod dashboard;
pub mod password_reset;
pub mod teams;
pub mod tickets;
pub mod users;
