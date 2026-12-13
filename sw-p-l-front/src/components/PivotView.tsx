"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { Card, CardHeader, Table, Th, Td } from "./ui";
import { formatEUR, formatPct } from "@/lib/format";
import { COLLABORATOR_TYPE_LABEL } from "@/lib/constants";

interface TypeRow { label: string; ca: number; cout: number; marge: number; n: number }
interface ClientRow { label: string; ca: number; n: number }

const MODES = [
  { key: "type", label: "Par type" },
  { key: "client", label: "Par client" },
] as const;
type Mode = (typeof MODES)[number]["key"];

export default function PivotView({
  byType,
  byClient,
  totalCa,
  periodLabel,
}: {
  byType: TypeRow[];
  byClient: ClientRow[];
  totalCa: number;
  periodLabel: string;
}) {
  const [mode, setMode] = useState<Mode>("type");

  return (
    <Card padded={false}>
      <CardHeader
        bordered
        title="Vue pivot"
        description={`Performance des ressources — ${periodLabel}.`}
        action={
          // Segmented control : deux vues d'un même tableau, pas deux actions.
          <div className="flex gap-0.5 bg-ink-900 border border-ink-600 rounded-lg p-0.5">
            {MODES.map((m) => (
              <button
                key={m.key}
                onClick={() => setMode(m.key)}
                aria-pressed={mode === m.key}
                className={clsx(
                  "h-7 px-2.5 rounded-[0.3125rem] text-13 font-medium transition-colors",
                  "focus-visible:outline-none focus-visible:shadow-focus",
                  mode === m.key
                    ? "bg-ink-800 text-mist-50 shadow-card"
                    : "text-mist-400 hover:text-mist-100"
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        }
      />
      <Table>
        <thead>
          <tr>
            <Th>{mode === "type" ? "Type de contrat" : "Client"}</Th>
            <Th numeric>Ressources</Th>
            <Th numeric>CA</Th>
            {mode === "type" && <Th numeric>Coût</Th>}
            {mode === "type" && <Th numeric>Marge</Th>}
            <Th numeric>% du CA total</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-600">
          {mode === "type"
            ? byType.map((r) => (
                <tr key={r.label} className="hover:bg-ink-900 transition-colors">
                  <Td strong>{COLLABORATOR_TYPE_LABEL[r.label] ?? r.label}</Td>
                  <Td numeric className="text-mist-300">{r.n}</Td>
                  <Td numeric strong>{formatEUR(r.ca)}</Td>
                  <Td numeric className="text-mist-300">{formatEUR(r.cout)}</Td>
                  <Td numeric className={r.marge >= 0 ? "text-positive-400" : "text-negative-400"}>{formatEUR(r.marge)}</Td>
                  <Td numeric className="text-mist-300">{formatPct(totalCa ? r.ca / totalCa : 0)}</Td>
                </tr>
              ))
            : byClient.map((r) => (
                <tr key={r.label} className="hover:bg-ink-900 transition-colors">
                  <Td strong>{r.label}</Td>
                  <Td numeric className="text-mist-300">{r.n}</Td>
                  <Td numeric strong>{formatEUR(r.ca)}</Td>
                  <Td numeric className="text-mist-300">{formatPct(totalCa ? r.ca / totalCa : 0)}</Td>
                </tr>
              ))}
          {(mode === "type" ? byType : byClient).length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-10 text-center text-sm text-mist-400">
                Rien à afficher pour ce mois.
              </td>
            </tr>
          )}
        </tbody>
      </Table>
    </Card>
  );
}
