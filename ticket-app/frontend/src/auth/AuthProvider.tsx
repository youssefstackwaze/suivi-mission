import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import type { Me } from '../api/types'
import { AuthContext, type AuthStatus } from './AuthContext'
import { clearToken, getToken, setToken, setUnauthorizedHandler } from './session'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<Me | null>(null)
  // A stored token means "probably logged in": validate it on mount (below).
  const [status, setStatus] = useState<AuthStatus>(() => (getToken() ? 'loading' : 'unauthenticated'))

  const clearSession = useCallback(() => {
    clearToken()
    setUser(null)
    setStatus('unauthenticated')
    queryClient.clear()
  }, [queryClient])

  // Global 401 ("session morte"): a valid-looking token the server rejected -> log out.
  useEffect(() => {
    setUnauthorizedHandler(clearSession)
    return () => setUnauthorizedHandler(null)
  }, [clearSession])

  // On mount with a stored token: validate it and load the current user.
  useEffect(() => {
    if (!getToken()) return
    let cancelled = false
    api
      .me()
      .then((me) => {
        if (cancelled) return
        setUser(me)
        setStatus('authenticated')
      })
      .catch(() => {
        if (cancelled) return
        clearToken()
        setStatus('unauthenticated')
      })
    return () => {
      cancelled = true
    }
    // Run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const resp = await api.login({ email, password })
    setToken(resp.token)
    setUser(resp.user)
    setStatus('authenticated')
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch {
      // Symbolic backend logout: clear the session regardless of the server's answer.
    }
    clearSession()
  }, [clearSession])

  return (
    <AuthContext value={{ status, user, login, logout, setUser }}>{children}</AuthContext>
  )
}
