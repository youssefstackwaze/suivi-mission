"use client";

import { useTransition } from "react";
import { Lock } from "lucide-react";
import { Card, CardHeader, Badge, Table, Th, Td } from "@/components/ui";
import { saveWeeklyMetric } from "@/lib/actions";
import { TEAM_METRICS } from "@/lib/constants";

interface MemberRow {
  userId: string;
  name: string;
  isMe: boolean;
  values: Record<string, number>;
}

export default function WeeklyMetricsTable({
  teamType,
  weekStart,
  members,
}: {
  teamType: "COMMERCIAL" | "RH";
  weekStart: string;
  members: MemberRow[];
}) {
  const [pending, startTransition] = useTransition();
  const metrics = TEAM_METRICS[teamType];

  function update(metricKey: string, value: string) {
    startTransition(() => saveWeeklyMetric(teamType, weekStart, metricKey, Number(value) || 0));
  }

  return (
    <Card padded={false}>
      <CardHeader
        bordered
        title="Activité hebdomadaire"
        description={`Semaine du ${weekStart}`}
        action={<Badge tone="signal">Chacun saisit ses propres chiffres</Badge>}
      />
      <Table>
        <thead>
          <tr>
            <Th>Nom</Th>
            {metrics.map((m) => (
              <Th key={m.key} numeric>{m.label}</Th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-600">
          {members.map((row) => (
            <tr key={row.userId} className={row.isMe ? "bg-signal-500/[0.04]" : "hover:bg-ink-900 transition-colors"}>
              <Td strong>
                <span className="inline-flex items-center gap-2">
                  {row.name}
                  {row.isMe ? (
                    <Badge tone="signal">vous</Badge>
                  ) : (
                    <Lock size={12} className="text-mist-400" aria-label="Saisie réservée à cette personne" />
                  )}
                </span>
              </Td>
              {metrics.map((m) => (
                <Td key={m.key} numeric className="font-sans">
                  {row.isMe ? (
                    <input
                      type="number"
                      aria-label={m.label}
                      defaultValue={row.values[m.key] ?? 0}
                      disabled={pending}
                      onBlur={(e) => update(m.key, e.target.value)}
                      className="w-16 h-8 text-right bg-ink-800 border border-ink-600 rounded-md px-2 text-13 font-mono tabular text-mist-50 outline-none transition-[border-color,box-shadow] hover:border-ink-500 focus:border-signal-500 focus:shadow-focus disabled:bg-ink-900"
                    />
                  ) : (
                    <span className="text-mist-400 font-mono tabular">{row.values[m.key] ?? 0}</span>
                  )}
                </Td>
              ))}
            </tr>
          ))}
          {members.length === 0 && (
            <tr>
              <td colSpan={metrics.length + 1} className="px-4 py-10 text-center text-sm text-mist-400">
                Aucun membre pour l'instant.
              </td>
            </tr>
          )}
        </tbody>
      </Table>
    </Card>
  );
}
