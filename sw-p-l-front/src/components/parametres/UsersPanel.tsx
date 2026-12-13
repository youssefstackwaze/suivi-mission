"use client";

import { useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { Card, CardHeader, Input, Select, Button, Badge, Field } from "@/components/ui";
import { createUser } from "@/lib/actions";

interface UserRow { id: string; name: string; email: string; role: { name: string } }
interface Role { id: string; name: string }
interface Collaborator { id: string; name: string }

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export default function UsersPanel({ users, roles, collaborators }: { users: UserRow[]; roles: Role[]; collaborators: Collaborator[] }) {
  const [showForm, setShowForm] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Card padded={false}>
      <CardHeader
        bordered
        title="Utilisateurs"
        description={`${users.length} compte(s) — chacun rattaché à un rôle.`}
        action={
          <Button size="sm" variant={showForm ? "subtle" : "ghost"} onClick={() => setShowForm((s) => !s)}>
            {showForm ? <X size={14} /> : <Plus size={14} />}
            {showForm ? "Annuler" : "Nouvel utilisateur"}
          </Button>
        }
      />

      {showForm && (
        <form
          action={(fd) => startTransition(() => createUser(fd).then(() => setShowForm(false)))}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-5 bg-ink-900 border-b border-ink-600 animate-fade-in-up"
        >
          <Field label="Nom">
            <Input name="name" required />
          </Field>
          <Field label="Email">
            <Input name="email" type="email" required />
          </Field>
          <Field label="Mot de passe initial">
            <Input name="password" type="password" required />
          </Field>
          <Field label="Rôle">
            <Select name="roleId" required>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field
              label="Lier à un collaborateur"
              hint="optionnel"
              help="Permet d'ouvrir la fiche Ressources correspondante depuis ce compte."
            >
              <Select name="collaboratorId" defaultValue="">
                <option value="">Aucun</option>
                {collaborators.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Création…" : "Créer l'utilisateur"}
            </Button>
          </div>
        </form>
      )}

      <div className="divide-y divide-ink-600">
        {users.map((u) => (
          <div key={u.id} className="flex items-center justify-between gap-3 px-5 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="h-8 w-8 shrink-0 rounded-full bg-ink-700 text-mist-200 grid place-items-center text-xs font-semibold">
                {initials(u.name)}
              </span>
              <div className="min-w-0">
                <p className="text-13 font-medium text-mist-50 truncate">{u.name}</p>
                <p className="text-xs text-mist-400 truncate">{u.email}</p>
              </div>
            </div>
            <Badge tone="signal">{u.role.name}</Badge>
          </div>
        ))}
        {users.length === 0 && <p className="px-5 py-8 text-center text-sm text-mist-400">Aucun utilisateur pour l'instant.</p>}
      </div>
    </Card>
  );
}
