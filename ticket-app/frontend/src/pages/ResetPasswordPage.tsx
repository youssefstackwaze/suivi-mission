import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api, ApiError } from '../api/client'
import type { ResetTokenInfo } from '../api/types'

const MIN_PASSWORD_LEN = 8

/**
 * Public page reached from the welcome email: `/reset-password?token=…`.
 * The new member (not logged in) sets their own password here.
 */
export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') ?? ''

  // With no token there's nothing to check: start resolved, and derive the error at render.
  const [checking, setChecking] = useState(token !== '')
  const [info, setInfo] = useState<ResetTokenInfo | null>(null)
  const [linkError, setLinkError] = useState<string | null>(null)

  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Validate the link once, so we can greet the user or show "lien invalide" before the form.
  useEffect(() => {
    if (!token) return
    let cancelled = false
    api
      .checkResetToken(token)
      .then((i) => !cancelled && setInfo(i))
      .catch((err) => {
        if (cancelled) return
        setLinkError(err instanceof ApiError ? err.message : 'Ce lien est invalide ou a expiré.')
      })
      .finally(() => !cancelled && setChecking(false))
    return () => {
      cancelled = true
    }
  }, [token])

  const effectiveError = token ? linkError : 'Lien invalide : aucun jeton fourni.'

  const tooShort = next.length > 0 && next.length < MIN_PASSWORD_LEN
  const mismatch = confirm.length > 0 && next !== confirm
  const canSubmit = next.length >= MIN_PASSWORD_LEN && !mismatch && !submitting

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setSubmitError(null)
    setSubmitting(true)
    try {
      await api.resetPassword({ token, new_password: next })
      navigate('/login', {
        replace: true,
        state: { flash: 'Mot de passe défini. Vous pouvez maintenant vous connecter.' },
      })
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Impossible de définir le mot de passe.')
      setSubmitting(false)
    }
  }

  if (checking) {
    return (
      <div className="auth-page">
        <div className="card form auth-card">
          <h1>Activation du compte</h1>
          <p className="muted">Vérification du lien…</p>
        </div>
      </div>
    )
  }

  if (effectiveError) {
    return (
      <div className="auth-page">
        <div className="card form auth-card">
          <h1>Lien invalide</h1>
          <p className="muted">{effectiveError}</p>
          <p className="form-error">
            Ce lien a peut-être expiré ou déjà été utilisé. Demandez un nouveau lien à votre
            administrateur.
          </p>
          <div className="form-actions">
            <Link className="btn btn-primary" to="/login">
              Retour à la connexion
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <form className="card form auth-card" onSubmit={onSubmit} noValidate>
        <h1>Bienvenue{info ? `, ${info.first_name}` : ''} 👋</h1>
        <p className="muted">Choisissez un mot de passe pour activer votre accès.</p>

        <label className="field">
          <span className="field-label">Nouveau mot de passe</span>
          <input
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            autoFocus
            required
          />
          {tooShort && (
            <span className="field-hint">Au moins {MIN_PASSWORD_LEN} caractères.</span>
          )}
        </label>

        <label className="field">
          <span className="field-label">Confirmer le mot de passe</span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
          />
          {mismatch && <span className="field-hint">Les deux mots de passe ne correspondent pas.</span>}
        </label>

        {submitError && <p className="form-error">{submitError}</p>}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
            {submitting ? 'Enregistrement…' : 'Définir mon mot de passe'}
          </button>
        </div>
      </form>
    </div>
  )
}
