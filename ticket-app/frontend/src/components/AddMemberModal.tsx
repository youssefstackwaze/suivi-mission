import { useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { useBusinessRoles, useCreateMember } from '../api/hooks'
import type { CreateUserResponse, Role } from '../api/types'
import { ROLE_LABEL } from '../labels'
import { Modal } from './Modal'

const ROLES: Role[] = ['agent', 'admin']

// Short French descriptions shown on the role-choice cards.
const ROLE_HINT: Record<Role, string> = {
  agent: "Crée et suit les tickets de l'équipe.",
  admin: "Gère l'équipe et ses membres.",
}

export function AddMemberModal({ onClose }: { onClose: () => void }) {
  const create = useCreateMember()
  const roles = useBusinessRoles() // the team's "rôle métier" catalogue (strict list)
  const [created, setCreated] = useState<CreateUserResponse | null>(null)
  const [values, setValues] = useState({
    email: '',
    first_name: '',
    last_name: '',
    business_role: '',
    role: 'agent' as Role,
  })

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) =>
    setValues((s) => ({ ...s, [key]: value }))

  const canSubmit =
    values.email.trim().length > 0 &&
    values.first_name.trim().length > 0 &&
    values.last_name.trim().length > 0 &&
    values.business_role.trim().length > 0 &&
    !create.isPending

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    create.mutate(
      { ...values, email: values.email.trim() },
      { onSuccess: (resp) => setCreated(resp) },
    )
  }

  const apiError =
    create.error instanceof ApiError ? create.error.message : create.error ? 'Erreur inattendue.' : null

  // Success view: a welcome email with the activation link was sent to the new member.
  if (created) {
    return (
      <Modal title="Membre ajouté" onClose={onClose}>
        <div className="modal-success">
          <div className="success-icon" aria-hidden="true">
            ✓
          </div>
          {created.email_sent ? (
            <p>
              Un email de bienvenue a été envoyé à <strong>{created.user.full_name}</strong> (
              {created.user.email}) avec un lien pour définir son mot de passe.
            </p>
          ) : (
            <p>
              Compte créé pour <strong>{created.user.full_name}</strong>. En revanche, l'email de
              bienvenue n'a pas pu être envoyé — vérifiez la configuration de l'envoi d'emails
              (SendGrid).
            </p>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Fermer
          </button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      title="Ajouter un membre"
      subtitle="Un mot de passe temporaire sera généré pour la première connexion."
      onClose={onClose}
    >
      <form className="modal-form" onSubmit={onSubmit} noValidate>
        <div className="modal-body">
          <label className="field">
            <span className="field-label">Email</span>
            <span className="input-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3 7 9 6 9-6" />
              </svg>
              <input
                type="email"
                value={values.email}
                onChange={(e) => set('email', e.target.value)}
                placeholder="prenom.nom@exemple-societe.fr"
                autoComplete="off"
                autoFocus
                required
              />
            </span>
          </label>

          <div className="field-row">
            <label className="field">
              <span className="field-label">Prénom</span>
              <input value={values.first_name} onChange={(e) => set('first_name', e.target.value)} required />
            </label>
            <label className="field">
              <span className="field-label">Nom</span>
              <input value={values.last_name} onChange={(e) => set('last_name', e.target.value)} required />
            </label>
          </div>

          <div className="field">
            <span className="field-label">Rôle métier</span>
            <select
              aria-label="Rôle métier"
              value={values.business_role}
              onChange={(e) => set('business_role', e.target.value)}
              disabled={roles.isPending}
            >
              <option value="" disabled>
                {roles.isPending ? 'Chargement…' : '— Choisir un rôle —'}
              </option>
              {roles.data?.map((r) => (
                <option key={r.id} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
            {roles.data?.length === 0 && (
              <span className="field-hint">
                Aucun rôle métier défini. Ajoutez-en via « Gérer les rôles métier ».
              </span>
            )}
          </div>

          <fieldset className="field role-choice">
            <legend className="field-label">Rôle applicatif</legend>
            <div className="role-cards">
              {ROLES.map((r) => (
                <label key={r} className={`role-card ${values.role === r ? 'is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="role"
                    value={r}
                    checked={values.role === r}
                    onChange={() => set('role', r)}
                  />
                  <span className="role-card-label">{ROLE_LABEL[r]}</span>
                  <span className="role-card-desc">{ROLE_HINT[r]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {apiError && <p className="form-error">{apiError}</p>}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
            {create.isPending ? 'Création…' : 'Créer le compte'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
