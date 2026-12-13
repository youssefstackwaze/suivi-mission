import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { LogoutButton } from '../auth/LogoutButton'
import { ROLE_LABEL } from '../labels'

type NavItem = { to: string; label: string; end?: boolean; icon: ReactNode }

// Sidebar links. Icons are inline SVGs drawn with `currentColor`, so they inherit the
// link's muted / hover / active color straight from the CSS — no icon library needed.
const NAV: NavItem[] = [
  { to: '/', end: true, label: 'Tableau de bord', icon: <DashboardIcon /> },
  { to: '/tickets', label: 'Tickets', icon: <TicketIcon /> },
  { to: '/equipe', label: 'Mon équipe', icon: <TeamIcon /> },
]

export function Layout() {
  const { user } = useAuth()
  // Managing the "rôle métier" catalogue is admin-only; the backend enforces it too.
  const canManage = user?.permissions.can_manage_team ?? false

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="logo" aria-hidden />
          Tickets
        </div>
        <nav className="nav">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              <span className="nav-icon" aria-hidden>
                {item.icon}
              </span>
              {item.label}
            </NavLink>
          ))}
          {canManage && (
            <NavLink to="/roles-metier">
              <span className="nav-icon" aria-hidden>
                <RolesIcon />
              </span>
              Rôle
            </NavLink>
          )}
        </nav>
        <div className="sidebar-footer">
          {user && (
            <div className="me-card">
              <span className="avatar" aria-hidden>
                {initials(user.full_name)}
              </span>
              <div className="me-info">
                <span className="me-name">{user.full_name}</span>
                <span className="me-meta">{ROLE_LABEL[user.role]}</span>
              </div>
            </div>
          )}
          <LogoutButton />
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}

// First letters of the first two words of the name, for the avatar circle.
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

const ICON_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

function DashboardIcon() {
  return (
    <svg {...ICON_PROPS}>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </svg>
  )
}

function TicketIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V4a2 2 0 0 1 2-2h8l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <circle cx="7" cy="7" r="1.3" />
    </svg>
  )
}

function TeamIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

function RolesIcon() {
  return (
    <svg {...ICON_PROPS}>
      <rect x="2.5" y="7" width="19" height="13" rx="2" />
      <path d="M16 7V5.5A1.5 1.5 0 0 0 14.5 4h-5A1.5 1.5 0 0 0 8 5.5V7" />
      <path d="M2.5 12.5h19" />
    </svg>
  )
}
