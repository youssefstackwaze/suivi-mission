"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Card, CardHeader, Button } from "@/components/ui";
import { formatMonthLabel } from "@/lib/format";
import { PNL_FLOW } from "@/lib/pnl-rows";
import type { PnlResult } from "@/lib/pnl-engine";

function isRateKey(key: string) {
  return key.toLowerCase().startsWith("taux");
}

// Une ligne du CSV par ligne du P&L, groupes dépliés. On exporte toujours le
// détail complet, indépendamment de ce qui est replié à l'écran : un fichier
// dont le contenu dépend de l'état de l'interface serait une mauvaise surprise.
function flattenRows(): { label: string; valueKey: keyof PnlResult; indent: boolean }[] {
  const rows: { label: string; valueKey: keyof PnlResult; indent: boolean }[] = [];

  for (const row of PNL_FLOW) {
    if (row.kind === "group") {
      rows.push({ label: row.label, valueKey: row.totalKey, indent: false });
      for (const d of row.detail) {
        rows.push({ label: d.label, valueKey: d.valueKey, indent: true });
      }
    } else {
      rows.push({ label: row.label, valueKey: row.valueKey, indent: false });
    }
  }

  return rows;
}

// Excel en français attend la virgule décimale et le point-virgule comme
// séparateur de colonnes. Les taux sortent en points de pourcentage (0,25 -> 25)
// pour rester lisibles sans reformatage.
function cell(pnl: PnlResult, valueKey: keyof PnlResult): string {
  const raw = pnl[valueKey] as unknown as number;
  if (typeof raw !== "number" || !Number.isFinite(raw)) return "";
  const n = isRateKey(String(valueKey)) ? raw * 100 : raw;
  return n.toFixed(2).replace(".", ",");
}

function escapeCsv(value: string): string {
  // Les libellés contiennent des points-virgules (« Sous-traitance (freelance
  // & partenaire) ») : sans guillemets, la colonne serait coupée en deux.
  return /[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function download(filename: string, csv: string) {
  // Le BOM est ce qui fait qu'Excel affiche « opérationnel » et non
  // « opÃ©rationnel » : sans lui il devine l'encodage et se trompe.
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}

export default function PnlExportPanel({
  view,
  month,
  monthly,
  yearly,
}: {
  view: "mensuel" | "annuel";
  month: string;
  monthly?: PnlResult;
  yearly?: PnlResult[];
}) {
  const [done, setDone] = useState(false);

  const columns: PnlResult[] = view === "mensuel" ? (monthly ? [monthly] : []) : (yearly ?? []);
  const year = month.slice(0, 4);

  function exportCsv() {
    const rows = flattenRows();

    const header = ["Ligne", ...columns.map((p) => formatMonthLabel(p.month))];
    const lines = [header.map(escapeCsv).join(";")];

    for (const r of rows) {
      const label = r.indent ? `  ${r.label}` : r.label;
      lines.push([escapeCsv(label), ...columns.map((p) => cell(p, r.valueKey))].join(";"));
    }

    const name = view === "mensuel" ? `pnl-${month}.csv` : `pnl-${year}.csv`;
    download(name, lines.join("\r\n"));

    setDone(true);
    setTimeout(() => setDone(false), 2500);
  }

  const description =
    view === "mensuel"
      ? `Le P&L de ${formatMonthLabel(month).toLowerCase()}, toutes lignes dépliées.`
      : `Les 12 mois de ${year} en colonnes, toutes lignes dépliées.`;

  return (
    <Card padded={false}>
      <CardHeader
        bordered
        title="Export"
        description={description}
        action={
          <Button size="sm" variant="ghost" onClick={exportCsv} disabled={columns.length === 0}>
            <Download size={14} />
            {done ? "Téléchargé" : "Exporter en CSV"}
          </Button>
        }
      />

      <p className="px-5 py-4 text-13 text-mist-400">
        Le fichier s&apos;ouvre directement dans Excel : séparateur point-virgule, virgule
        décimale, accents préservés. Les corrections manuelles sont incluses telles
        qu&apos;elles apparaissent à l&apos;écran.
      </p>
    </Card>
  );
}
