"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { Card, CardHeader, Input, Button, Table, Th, Td } from "@/components/ui";
import { createRole, toggleFeaturePermission } from "@/lib/actions";
import { FEATURE_KEYS, FEATURE_LABEL } from "@/lib/constants";

// La matrice liste les FONCTIONNALITÉS, pas les entrées de menu. Elle était
// pilotée par NAV_ITEMS, qui n'en contient que 5 sur 7 : les droits des deux
// pages Équipe n'avaient aucune case et ne pouvaient être posés que par le seed.
const FEATURE_ROWS = Object.values(FEATURE_KEYS).map((key) => ({
  key,
  label: FEATURE_LABEL[key] ?? key,
}));

interface Role { id: string; name: string }
interface Permission { roleId: string; featureKey: string; canAccess: boolean }

export default function PermissionsMatrix({ roles, permissions }: { roles: Role[]; permissions: Permission[] }) {
  const [pending, startTransition] = useTransition();
  const [newRole, setNewRole] = useState("");

  function isChecked(roleId: string, featureKey: string) {
    return !!permissions.find((p) => p.roleId === roleId && p.featureKey === featureKey)?.canAccess;
  }

  return (
    <Card padded={false}>
      <CardHeader
        bordered
        title="Rôles & permissions"
        description="Coche une case pour ouvrir la fonctionnalité à un rôle."
        action={
          <form
            action={(fd) => startTransition(() => createRole(fd).then(() => setNewRole("")))}
            className="flex items-center gap-2"
          >
            <Input
              name="name"
              placeholder="Nom du nouveau rôle"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="w-48"
            />
            <Button type="submit" size="sm" variant="ghost" disabled={pending || !newRole}>
              <Plus size={14} /> Ajouter
            </Button>
          </form>
        }
      />

      <Table>
        <thead>
          <tr>
            <Th>Fonctionnalité</Th>
            {roles.map((r) => (
              <Th key={r.id} className="text-center">{r.name}</Th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-600">
          {FEATURE_ROWS.map((item) => (
            <tr key={item.key} className="hover:bg-ink-900 transition-colors">
              <Td strong>{item.label}</Td>
              {roles.map((r) => (
                <Td key={r.id} className="text-center">
                  <input
                    type="checkbox"
                    aria-label={`${item.label} — ${r.name}`}
                    defaultChecked={isChecked(r.id, item.key)}
                    disabled={pending}
                    onChange={(e) => startTransition(() => toggleFeaturePermission(r.id, item.key, e.target.checked))}
                    className="w-4 h-4 rounded accent-signal-500 cursor-pointer disabled:cursor-not-allowed"
                  />
                </Td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>

      <p className="px-5 py-3.5 border-t border-ink-600 text-xs text-mist-400">
        Chaque utilisateur est ensuite rattaché à un rôle dans la section ci-dessous.
      </p>
    </Card>
  );
}
