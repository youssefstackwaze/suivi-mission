import { Navigate, Outlet } from 'react-router'
import { Loading } from '../components/QueryStates'
import { useAuth } from './AuthContext'

/** Gate for every protected route: wait while validating, else send to /login. */
export function RequireAuth() {
  const { status } = useAuth()
  if (status === 'loading') return <Loading label="Chargement…" />
  if (status === 'unauthenticated') return <Navigate to="/login" replace />
  return <Outlet />
}
