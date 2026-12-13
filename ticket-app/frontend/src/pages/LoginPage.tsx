import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'

export function LoginPage() {
  const { status, login } = useAuth()
  const location = useLocation()
  // Set when arriving from the reset-password page (see ResetPasswordPage).
  const flash = (location.state as { flash?: string } | null)?.flash ?? null
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Already logged in: PasswordGate will send pending-change users on to /change-password.
  if (status === 'authenticated') return <Navigate to="/" replace />

  const canSubmit = email.trim().length > 0 && password.length > 0 && !submitting

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setError(null)
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      // On success, status flips to 'authenticated' and the <Navigate> above redirects.
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Connexion impossible. Réessayez.')
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <form className="card form auth-card" onSubmit={onSubmit} noValidate>
        <h1>Connexion</h1>
        <p className="muted">Accédez à votre espace de gestion des tickets.</p>

        {flash && <p className="flash">{flash}</p>}

        <label className="field">
          <span className="field-label">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="prenom.nom@exemple-societe.fr"
            autoComplete="username"
            autoFocus
            required
          />
        </label>

        <label className="field">
          <span className="field-label">Mot de passe</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>

        {error && <p className="form-error">{error}</p>}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
            {submitting ? 'Connexion…' : 'Se connecter'}
          </button>
        </div>
      </form>
    </div>
  )
}
