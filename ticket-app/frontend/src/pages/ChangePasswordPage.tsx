import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { ApiError } from '../api/client'
import { useChangePassword, useLogout } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'

export function ChangePasswordPage() {
  const { user } = useAuth()
  const logout = useLogout()
  const change = useChangePassword()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')

  // Reached only with a pending change; once done (or never needed), go to the app.
  if (user && !user.must_change_password) return <Navigate to="/" replace />

  const mismatch = confirm.length > 0 && next !== confirm
  const canSubmit = current.length > 0 && next.length > 0 && !mismatch && !change.isPending

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    // onSuccess (in useChangePassword) refreshes the user -> the guard above redirects.
    change.mutate({ current_password: current, new_password: next })
  }

  const apiError =
    change.error instanceof ApiError ? change.error.message : change.error ? 'Erreur inattendue.' : null

  return (
    <div className="auth-page">
      <form className="card form auth-card" onSubmit={onSubmit} noValidate>
        <h1>Changer le mot de passe</h1>
        <p className="muted">
          Pour des raisons de sécurité, définissez un nouveau mot de passe avant de continuer.
        </p>

        <label className="field">
          <span className="field-label">Mot de passe actuel</span>
          <input
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
            autoFocus
            required
          />
        </label>

        <label className="field">
          <span className="field-label">Nouveau mot de passe</span>
          <input
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>

        <label className="field">
          <span className="field-label">Confirmer le nouveau mot de passe</span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
          />
          {mismatch && <span className="field-hint">Les deux mots de passe ne correspondent pas.</span>}
        </label>

        {apiError && <p className="form-error">{apiError}</p>}

        <div className="form-actions">
          <button type="button" className="btn" onClick={() => void logout()}>
            Se déconnecter
          </button>
          <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
            {change.isPending ? 'Enregistrement…' : 'Valider'}
          </button>
        </div>
      </form>
    </div>
  )
}
