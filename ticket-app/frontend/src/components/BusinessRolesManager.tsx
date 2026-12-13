import { useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import {
  useBusinessRoles,
  useCreateBusinessRole,
  useDeleteBusinessRole,
  useUpdateBusinessRole,
} from '../api/hooks'
import type { BusinessRole } from '../api/types'
import { Empty, ErrorBox, Loading } from './QueryStates'

const errMsg = (err: unknown) => (err instanceof ApiError ? err.message : 'Erreur inattendue.')

/** One catalogue row: rename in place, or delete. */
function RoleRow({ role }: { role: BusinessRole }) {
  const update = useUpdateBusinessRole()
  const remove = useDeleteBusinessRole()
  const [name, setName] = useState(role.name)
  const [error, setError] = useState<string | null>(null)

  const dirty = name.trim().length > 0 && name.trim() !== role.name
  const busy = update.isPending || remove.isPending

  const save = () => {
    if (!dirty) return
    setError(null)
    update.mutate(
      { id: role.id, input: { name: name.trim() } },
      { onError: (e) => setError(errMsg(e)) },
    )
  }

  return (
    <li className="role-admin-row">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label={`Renommer ${role.name}`}
      />
      <button type="button" className="btn" onClick={save} disabled={!dirty || busy}>
        Renommer
      </button>
      <button
        type="button"
        className="btn btn-danger"
        onClick={() => {
          setError(null)
          remove.mutate(role.id, { onError: (e) => setError(errMsg(e)) })
        }}
        disabled={busy}
      >
        Supprimer
      </button>
      {error && <span className="role-admin-error">{error}</span>}
    </li>
  )
}

/**
 * The team's "rôle métier" catalogue: the list with rename / delete per row, plus an add form.
 * Rendered both inside the modal (TeamPage) and on the dedicated Rôles métier page.
 */
export function BusinessRolesManager() {
  const roles = useBusinessRoles()
  const create = useCreateBusinessRole()
  const [newName, setNewName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const add = (e: FormEvent) => {
    e.preventDefault()
    const name = newName.trim()
    if (!name || create.isPending) return
    setError(null)
    create.mutate(
      { name },
      {
        onSuccess: () => setNewName(''),
        onError: (err) => setError(errMsg(err)),
      },
    )
  }

  return (
    <div className="roles-manager">
      {roles.isPending ? (
        <Loading />
      ) : roles.error ? (
        <ErrorBox error={roles.error} />
      ) : roles.data.length === 0 ? (
        <Empty>Aucun rôle métier. Ajoutez-en un ci-dessous.</Empty>
      ) : (
        <ul className="role-admin-list">
          {roles.data.map((r) => (
            <RoleRow key={r.id} role={r} />
          ))}
        </ul>
      )}

      <form className="role-admin-add" onSubmit={add}>
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nouveau rôle métier"
          aria-label="Nouveau rôle métier"
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!newName.trim() || create.isPending}
        >
          Ajouter
        </button>
      </form>

      {error && <p className="form-error">{error}</p>}
    </div>
  )
}
