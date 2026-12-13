import { createContext, useContext } from 'react'
import type { Me } from '../api/types'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export interface AuthContextValue {
  status: AuthStatus
  user: Me | null
  /** Logs in with credentials. Throws the ApiError on failure so the form can show it. */
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  /** Refreshes the cached current user (e.g. after a forced password change). */
  setUser: (user: Me) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
