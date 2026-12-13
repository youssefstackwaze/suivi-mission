"use client";

import { useTransition } from "react";
import { Check } from "lucide-react";
import { Card, CardHeader, Input, Button, Field } from "../ui";
import { upsertIndirectEntry } from "@/lib/actions";
import { INDIRECT_LINE_LABEL } from "@/lib/constants";

type IndirectEntry = { lineCode: string; amount: number; note: string | null };

const GROUPS: { title: string; description: string; lines: readonly string[] }[] = [
  {
    title: "Salaires & charges de structure",
    description: "Masse salariale non affectée à une mission client.",
    lines: [
      "SALAIRE_FIXE_STRUCTURE",
      "SALAIRE_VARIABLE_STRUCTURE",
      "CHARGES_SOCIALES_STRUCTURE",
      "PROVISION_CONGES_RTT_STRUCTURE",
      "CHARGES_SOC_CONGES_RTT_STRUCTURE",
    ],
  },
  {
    title: "Dépenses FR",
    description: "Dirigeant, sous-traitance et refacturation groupe.",
    lines: ["DEPENSE_FR_SALAIRE_DIRIGEANT", "DEPENSE_FR_SOUS_TRAITANCE", "DEPENSE_FR_MANAGEMENT_FEES"],
  },
  {
    title: "Autres charges indirectes",
    description: "Postes hors exploitation courante.",
    lines: ["IMPOTS_ET_TAXES", "DOTATIONS_AMORTISSEMENTS"],
  },
  {
    title: "Résultat financier & exceptionnel",
    description: "Ces lignes s'appliquent en bas du P&L, après l'EBITDA.",
    lines: ["CHARGES_FINANCIERES", "PRODUITS_FINANCIERS", "PARTICIPATION_SALARIES", "REGULARISATION_EXERCICE_ANTERIEUR"],
  },
];

export default function IndirectSection({ month, indirectEntries }: { month: string; indirectEntries: IndirectEntry[] }) {
  const byCode = new Map(indirectEntries.map((e) => [e.lineCode, e]));

  return (
    <div className="space-y-3">
      {GROUPS.map((group) => (
        <Card key={group.title} padded={false}>
          <CardHeader bordered title={group.title} description={group.description} />
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
            {group.lines.map((line) => (
              <IndirectRow key={line} month={month} lineCode={line} entry={byCode.get(line)} />
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}

function IndirectRow({ month, lineCode, entry }: { month: string; lineCode: string; entry?: IndirectEntry }) {
  const [pending, startTransition] = useTransition();

  return (
    <form action={(fd) => startTransition(() => upsertIndirectEntry(fd))} className="flex items-end gap-2">
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="lineCode" value={lineCode} />
      <div className="flex-1 min-w-0">
        <Field label={INDIRECT_LINE_LABEL[lineCode]} hint="€">
          <Input name="amount" type="number" step="0.01" defaultValue={entry?.amount ?? ""} placeholder="0" />
        </Field>
      </div>
      <Button type="submit" size="sm" variant="ghost" disabled={pending} aria-label="Enregistrer cette ligne">
        {pending ? "…" : <Check size={15} />}
      </Button>
    </form>
  );
}
