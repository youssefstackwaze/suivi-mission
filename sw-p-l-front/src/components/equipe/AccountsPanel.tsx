"use client";

import { useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { Card, CardHeader, Input, Button, Badge, Field } from "@/components/ui";
import { createAccount, upsertAccountReview } from "@/lib/actions";

interface AccountRow {
  id: string;
  name: string;
  ownerName: string;
  review?: { caGenerated: number; newContractSigned: boolean; note: string | null };
}

export default function AccountsPanel({ month, accounts }: { month: string; accounts: AccountRow[] }) {
  const [showForm, setShowForm] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Card padded={false}>
      <CardHeader
        bordered
        title="Comptes clients"
        description="Rétrospective mensuelle : ce que chaque compte a produit, et pourquoi."
        action={
          <Button size="sm" variant={showForm ? "subtle" : "ghost"} onClick={() => setShowForm((s) => !s)}>
            {showForm ? <X size={14} /> : <Plus size={14} />}
            {showForm ? "Annuler" : "Nouveau compte"}
          </Button>
        }
      />

      {showForm && (
        <form
          action={(fd) => startTransition(() => createAccount(fd).then(() => setShowForm(false)))}
          className="flex items-end gap-3 p-5 bg-ink-900 border-b border-ink-600 animate-fade-in-up"
        >
          <div className="flex-1">
            <Field label="Nom du compte">
              <Input name="name" required placeholder="Ex : Sopra" />
            </Field>
          </div>
          <Button type="submit" disabled={pending}>Ajouter</Button>
        </form>
      )}

      <div className="divide-y divide-ink-600">
        {accounts.map((a) => {
          const noActivity = (!a.review || a.review.caGenerated === 0) && !a.review?.newContractSigned;
          return (
            <div key={a.id} className="px-5 py-4">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="min-w-0">
                  <p className="text-13 font-medium text-mist-50 truncate">{a.name}</p>
                  <p className="text-xs text-mist-400 truncate">{a.ownerName}</p>
                </div>
                {noActivity ? (
                  <Badge tone="negative">Pas de CA ce mois — à creuser</Badge>
                ) : (
                  <Badge tone="positive">{a.review?.newContractSigned ? "Nouveau contrat" : "Actif"}</Badge>
                )}
              </div>
              <form action={(fd) => startTransition(() => upsertAccountReview(fd))} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="accountId" value={a.id} />
                <input type="hidden" name="month" value={month} />
                <div className="w-32">
                  <Field label="CA généré" hint="€">
                    <Input name="caGenerated" type="number" defaultValue={a.review?.caGenerated ?? 0} />
                  </Field>
                </div>
                <label className="flex items-center gap-2 text-13 text-mist-300 h-9 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    name="newContractSigned"
                    defaultChecked={a.review?.newContractSigned}
                    className="w-4 h-4 rounded accent-signal-500 cursor-pointer"
                  />
                  Nouveau contrat signé
                </label>
                <div className="flex-1 min-w-[13rem]">
                  <Field label="Note" hint="root cause si rien">
                    <Input name="note" defaultValue={a.review?.note ?? ""} placeholder="Ex : aucun contact depuis 6 semaines" />
                  </Field>
                </div>
                <Button type="submit" size="sm" variant="subtle" disabled={pending}>Enregistrer</Button>
              </form>
            </div>
          );
        })}
        {accounts.length === 0 && (
          <p className="px-5 py-8 text-center text-sm text-mist-400">Aucun compte suivi pour l'instant.</p>
        )}
      </div>
    </Card>
  );
}
