import { Navigate, Outlet } from 'react-router'
import { useAuth } from './AuthContext'

/** Under RequireAuth: force accounts with a pending password change to /change-password
 *  before they can reach the app. (The change-password route sits outside this gate.) */
export function PasswordGate() {
  const { user } = useAuth()
  if (user?.must_change_password) return <Navigate to="/change-password" replace />
  return <Outlet />
}
