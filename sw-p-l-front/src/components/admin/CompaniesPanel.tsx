"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Plus, X, ArrowRight, UserPlus } from "lucide-react";
import { Card, CardHeader, Input, Button, Field, Table, Th, Td, EmptyState } from "@/components/ui";
import { createCompany, createCompanyAdmin } from "@/lib/platform-actions";

interface CompanyRow {
  id: string;
  name: string;
  slug: string;
  schemaName: string;
  members: number;
}

export default function CompaniesPanel({ companies }: { companies: CompanyRow[] }) {
  const [showCompany, setShowCompany] = useState(false);
  const [adminFor, setAdminFor] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Les actions lèvent (droit manquant, nom déjà pris, email déjà chez Clerk) :
  // sans ce catch l'échec resterait invisible.
  const run = (fn: () => Promise<unknown>, onDone: () => void) =>
    startTransition(() => {
      setError(null);
      fn()
        .then(onDone)
        .catch((e: Error) => setError(e?.message || "Opération refusée."));
    });

  return (
    <Card padded={false}>
      <CardHeader
        bordered
        title="Sociétés"
        description={`${companies.length} société(s). Créer une société crée son schéma en base et ses rôles de départ.`}
        action={
          <Button size="sm" variant={showCompany ? "subtle" : "ghost"} onClick={() => setShowCompany((s) => !s)}>
            {showCompany ? <X size={14} /> : <Plus size={14} />}
            {showCompany ? "Annuler" : "Nouvelle société"}
          </Button>
        }
      />

      {showCompany && (
        <form
          action={(fd) => run(() => createCompany(fd), () => setShowCompany(false))}
          className="p-5 bg-ink-900 border-b border-ink-600 space-y-3 animate-fade-in-up"
        >
          <Field label="Nom de la société" help="L'adresse sera dérivée du nom : « Cabinet Nord » donne /cabinet-nord.">
            <Input name="name" required placeholder="ex. Cabinet Nord" />
          </Field>
          <Button type="submit" disabled={pending}>
            {pending ? "Création…" : "Créer la société"}
          </Button>
        </form>
      )}

      {error && (
        <p className="text-13 text-negative-400 bg-negative-500/10 border-b border-negative-500/25 px-5 py-2.5">
          {error}
        </p>
      )}

      {companies.length === 0 ? (
        <div className="p-5">
          <EmptyState
            title="Aucune société"
            description="Crée une première société : son schéma, ses tables et ses rôles seront provisionnés automatiquement."
          />
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Société</Th>
              <Th>Adresse</Th>
              <Th>Schéma</Th>
              <Th className="text-center">Membres</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-600">
            {companies.map((c) => (
              <tr key={c.id} className="hover:bg-ink-900 transition-colors align-top">
                <Td strong>{c.name}</Td>
                <Td>
                  <Link href={`/${c.slug}`} className="text-signal-400 hover:text-signal-300 inline-flex items-center gap-1">
                    /{c.slug} <ArrowRight size={13} />
                  </Link>
                </Td>
                <Td className="font-mono text-xs text-mist-400">{c.schemaName}</Td>
                <Td className="text-center">{c.members}</Td>
                <Td className="text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => setAdminFor(adminFor === c.id ? null : c.id)}
                  >
                    <UserPlus size={14} /> Administrateur
                  </Button>

                  {adminFor === c.id && (
                    <form
                      action={(fd) => run(() => createCompanyAdmin(fd), () => setAdminFor(null))}
                      className="mt-3 grid gap-2 text-left bg-ink-900 border border-ink-600 rounded-lg p-3 animate-fade-in-up"
                    >
                      <input type="hidden" name="companyId" value={c.id} />
                      <Field label="Nom">
                        <Input name="name" required placeholder="Prénom Nom" />
                      </Field>
                      <Field label="Email">
                        <Input name="email" type="email" required />
                      </Field>
                      <Field label="Mot de passe initial">
                        <Input name="password" type="password" required minLength={8} />
                      </Field>
                      <Button type="submit" size="sm" disabled={pending}>
                        {pending ? "Création…" : "Créer l'administrateur"}
                      </Button>
                    </form>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
