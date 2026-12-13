"use client";

import { useState, useTransition } from "react";
import { Trash2, Plus, X } from "lucide-react";
import { Card, CardHeader, Input, Select, Button, Field, IconButton } from "../ui";
import { createCharge, deleteCharge } from "@/lib/actions";
import { CHARGE_CATEGORY_LABEL, CHARGE_CATEGORY_ORDER } from "@/lib/constants";
import { formatEUR } from "@/lib/format";

type Charge = { id: string; category: string; label: string; amount: number; note: string | null };

export default function ChargesSection({ month, charges }: { month: string; charges: Charge[] }) {
  const [pending, startTransition] = useTransition();
  const total = charges.reduce((a, c) => a + c.amount, 0);
  const [showadd,setshowadd]=useState<boolean>(false);
  return (
    <div className="space-y-3">
      {showadd && (
        <Card className="animate-fade-in-up">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-mist-50">Ajouter une charge</h3>
            <IconButton label="Fermer le formulaire" onClick={() => setshowadd(false)}>
              <X size={15} />
            </IconButton>
          </div>
          <form action={(fd) => startTransition(() => createCharge(fd))} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="month" value={month} />
            <div className="w-64">
              <Field label="Catégorie">
                <Select name="category" required defaultValue={CHARGE_CATEGORY_ORDER[0]}>
                  {CHARGE_CATEGORY_ORDER.map((cat) => (
                    <option key={cat} value={cat}>{CHARGE_CATEGORY_LABEL[cat]}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="flex-1 min-w-[12rem]">
              <Field label="Libellé">
                <Input name="label" required placeholder="Ex : Bureau Paris 9e" />
              </Field>
            </div>
            <div className="w-40">
              <Field label="Montant" hint="€">
                <Input name="amount" type="number" step="0.01" required placeholder="0" />
              </Field>
            </div>
            <Button type="submit" disabled={pending}>
              <Plus size={15} /> Ajouter
            </Button>
          </form>
        </Card>
      )}

      <Card padded={false}>
        <CardHeader
          bordered
          title="Charges directes du mois"
          description={`${charges.length} ligne(s) saisie(s)`}
          action={
            <div className="flex items-center gap-4">
              <span className="text-base font-semibold font-mono tabular text-mist-50">{formatEUR(total)}</span>
              {!showadd && (
                <Button size="sm" variant="ghost" onClick={() => setshowadd(true)}>
                  <Plus size={14} /> Ajouter
                </Button>
              )}
            </div>
          }
        />
        <div className="divide-y divide-ink-600">
          {CHARGE_CATEGORY_ORDER.map((cat) => {
            const rows = charges.filter((c) => c.category === cat);
            if (rows.length === 0) return null;
            const sousTotal = rows.reduce((a, r) => a + r.amount, 0);
            return (
              <div key={cat} className="px-5 py-4">
                <div className="flex items-baseline justify-between gap-3 mb-2.5">
                  <p className="text-xs font-medium text-mist-400 uppercase tracking-[0.04em]">
                    {CHARGE_CATEGORY_LABEL[cat]}
                  </p>
                  <span className="text-xs font-mono tabular text-mist-400">{formatEUR(sousTotal)}</span>
                </div>
                <div className="space-y-0.5">
                  {rows.map((r) => (
                    <div
                      key={r.id}
                      className="group flex items-center justify-between gap-3 text-13 -mx-2 px-2 py-1.5 rounded-md hover:bg-ink-900 transition-colors"
                    >
                      <span className="text-mist-100 truncate">{r.label}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono tabular text-mist-50">{formatEUR(r.amount)}</span>
                        <IconButton
                          label="Supprimer cette charge"
                          onClick={() => startTransition(() => deleteCharge(r.id))}
                          className="h-6 w-6 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-negative-400"
                        >
                          <Trash2 size={13} />
                        </IconButton>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          {charges.length === 0 && (
            <p className="px-5 py-10 text-center text-sm text-mist-400">Aucune charge saisie pour ce mois.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
