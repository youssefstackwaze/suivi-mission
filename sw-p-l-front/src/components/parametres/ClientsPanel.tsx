"use client";

import { useState, useTransition } from "react";
import { Plus, X, Trash2 } from "lucide-react";
import { Card, CardHeader, Input, Button, Field, Table, Th, Td, EmptyState } from "@/components/ui";
import { createClient, updateClientPlafond, deleteClient } from "@/lib/actions";

interface ClientRow {
  id: string;
  name: string;
  plafondAnnuel: number | null;
}

export default function ClientsPanel({ clients }: { clients: ClientRow[] }) {
  const [showForm, setShowForm] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Les actions lèvent en cas de refus (droit manquant, doublon de nom) : sans
  // ce catch, l'échec resterait invisible et la ligne semblerait enregistrée.
  const run = (fn: () => Promise<unknown>) =>
    startTransition(() => {
      setError(null);
      fn().catch(() => setError("Enregistrement refusé. Recharge la page pour voir l'état réel."));
    });

  return (
    <Card padded={false}>
      <CardHeader
        bordered
        title="Clients"
        description={`${clients.length} client(s) — le plafond annuel s'applique par défaut à leurs missions.`}
        action={
          <Button size="sm" variant={showForm ? "subtle" : "ghost"} onClick={() => setShowForm((s) => !s)}>
            {showForm ? <X size={14} /> : <Plus size={14} />}
            {showForm ? "Annuler" : "Nouveau client"}
          </Button>
        }
      />

      {showForm && (
        <form
          action={(fd) => run(() => createClient(fd).then(() => setShowForm(false)))}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-5 bg-ink-900 border-b border-ink-600 animate-fade-in-up"
        >
          <Field label="Nom du client">
            <Input name="name" required placeholder="ex. Orange" />
          </Field>

          <Field label="Plafond annuel (jours)" help="Laisser vide si le client n'impose aucun plafond.">
            <Input name="plafondAnnuel" type="number" min="0" step="1" placeholder="ex. 210" />
          </Field>

          <div className="sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Enregistrement…" : "Ajouter le client"}
            </Button>
          </div>
        </form>
      )}

      {error && (
        <p className="text-13 text-negative-400 bg-negative-500/10 border-b border-negative-500/25 px-5 py-2.5">
          {error}
        </p>
      )}

      {clients.length === 0 ? (
        <div className="p-5">
          <EmptyState
            title="Aucun client déclaré"
            description="Ajoute tes clients ici pour leur fixer un plafond annuel de jours facturables, au lieu de le ressaisir sur chaque mission."
          />
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Client</Th>
              <Th className="text-center">Plafond annuel (jours)</Th>
              <Th className="text-right">Action</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-600">
            {clients.map((c) => (
              <tr key={c.id} className="hover:bg-ink-900 transition-colors">
                <Td strong>{c.name}</Td>

                <Td className="text-center">
                  {/* Champ non contrôlé + onBlur : on n'écrit qu'une fois la
                      saisie terminée, pas à chaque frappe. */}
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={c.plafondAnnuel ?? ""}
                    disabled={pending}
                    placeholder="aucun"
                    className="w-28 mx-auto text-center"
                    aria-label={`Plafond annuel — ${c.name}`}
                    onBlur={(e) => {
                      const raw = e.target.value.trim();
                      const next = raw === "" ? null : Number(raw);
                      if (next === (c.plafondAnnuel ?? null)) return;
                      run(() => updateClientPlafond(c.id, next));
                    }}
                  />
                </Td>

                <Td className="text-right">
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={pending}
                    onClick={() => run(() => deleteClient(c.id))}
                  >
                    <Trash2 size={14} /> Supprimer
                  </Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
