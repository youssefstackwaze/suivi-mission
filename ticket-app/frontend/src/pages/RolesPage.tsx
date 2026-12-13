import { Navigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { BusinessRolesManager } from '../components/BusinessRolesManager'

/** Dedicated view for the team's "rôle métier" catalogue (the sidebar "Rôles métier" entry). */
export function RolesPage() {
  const { user } = useAuth()
  // Admin-only management view; non-admins are bounced to the dashboard (backend enforces writes too).
  if (!user?.permissions.can_manage_team) return <Navigate to="/" replace />

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Rôles métier</h1>
          <p className="muted">La liste proposée à la création d'un membre de votre équipe.</p>
        </div>
      </div>
      <div className="card">
        <BusinessRolesManager />
      </div>
    </section>
  )
}
