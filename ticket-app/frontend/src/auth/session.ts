// The JWT lives in localStorage (spec.md:289) and is sent as `Authorization: Bearer`.
// This module is framework-free so `api/client.ts` can read the token without importing React.

const KEY = 'auth.token'

export function getToken(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function setToken(token: string): void {
  try {
    localStorage.setItem(KEY, token)
  } catch {
    // storage unavailable: the session just won't survive a reload
  }
}

export function clearToken(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}

// Relay for the global "session morte" (401) case. AuthProvider registers a handler that
// clears the session and shows the login page; the query/mutation caches call it on a 401.
let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn
}

export function notifyUnauthorized(): void {
  unauthorizedHandler?.()
}
