"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { useCompanySlug } from "@/lib/use-company-slug";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { Input, Card, CardHeader, Badge, Table, Th, Td } from "./ui";
import { formatEUR, formatPct } from "@/lib/format";
import type { CollaboratorMonthSummary } from "@/lib/data";

type SortKey = "name" | "ca" | "cout" | "marge";

export default function ResourceTable({
  summaries,
  totalCa,
  periodQuery,
}: {
  summaries: CollaboratorMonthSummary[];
  totalCa: number;
  /** Query string de la période courante, propagée aux fiches collaborateur. */
  periodQuery: string;
}) {
  const companySlug = useCompanySlug();
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("ca");
  const [sortDesc, setSortDesc] = useState(true);

  const filtered = useMemo(() => {
    let rows = summaries.filter((s) => s.name.toLowerCase().includes(query.toLowerCase()));
    rows = [...rows].sort((a, b) => {
      if (sortKey === "name") return sortDesc ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name);
      return sortDesc ? b[sortKey] - a[sortKey] : a[sortKey] - b[sortKey];
    });
    return rows;
  }, [summaries, query, sortKey, sortDesc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDesc((d) => !d);
    else {
      setSortKey(key);
      setSortDesc(true);
    }
  }

  const headers: { key: SortKey; label: string; numeric?: boolean }[] = [
    { key: "name", label: "Collaborateur" },
    { key: "ca", label: "CA", numeric: true },
    { key: "cout", label: "Coût", numeric: true },
    { key: "marge", label: "Marge", numeric: true },
  ];

  return (
    <Card padded={false}>
      <CardHeader
        bordered
        title="Détail par collaborateur"
        description={`${filtered.length} sur ${summaries.length} collaborateur(s)`}
        action={
          <div className="relative w-56">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mist-400 pointer-events-none" />
            <Input
              placeholder="Rechercher…"
              className="pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        }
      />
      <Table>
        <thead>
          <tr>
            {headers.map((h) => {
              const active = sortKey === h.key;
              return (
                <Th
                  key={h.key}
                  numeric={h.numeric}
                  aria-sort={active ? (sortDesc ? "descending" : "ascending") : "none"}
                  className={clsx(
                    "select-none cursor-pointer transition-colors hover:text-mist-100",
                    active && "text-mist-100"
                  )}
                  onClick={() => toggleSort(h.key)}
                >
                  <span className={clsx("inline-flex items-center gap-1", h.numeric && "flex-row-reverse")}>
                    {h.label}
                    {active &&
                      (sortDesc ? (
                        <ChevronDown size={13} className="text-signal-500" />
                      ) : (
                        <ChevronUp size={13} className="text-signal-500" />
                      ))}
                  </span>
                </Th>
              );
            })}
            <Th numeric>% du CA</Th>
            <Th>Contrats / missions</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-600">
          {filtered.map((s) => {
            const share = totalCa ? s.ca / totalCa : 0;
            return (
              <tr key={s.collaboratorId} className="hover:bg-ink-900 transition-colors">
                <Td>
                  <Link
                    href={`/${companySlug}/ressources/${s.collaboratorId}?${periodQuery}&from=ressources`}
                    className="font-medium text-mist-50 hover:text-signal-400 transition-colors"
                  >
                    {s.name}
                  </Link>
                </Td>
                <Td numeric strong>
                  {s.ca ? formatEUR(s.ca) : "—"}
                </Td>
                <Td numeric className="text-mist-300">
                  {formatEUR(s.cout)}
                </Td>
                <Td numeric className={s.marge >= 0 ? "text-positive-400" : "text-negative-400"}>
                  {formatEUR(s.marge)}
                </Td>
                <Td numeric className="font-sans">
                  <Badge tone="signal">{formatPct(share)}</Badge>
                </Td>
                <Td>
                  {s.hasMission ? (
                    <Badge>
                      {s.contracts.length} contrat(s), {s.contracts.flatMap((c) => c.missions).length} mission(s)
                    </Badge>
                  ) : (
                    <Badge tone="warn">Sans mission — interco</Badge>
                  )}
                </Td>
              </tr>
            );
          })}
          {filtered.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-12 text-center text-sm text-mist-400">
                Aucun résultat pour ces filtres.
              </td>
            </tr>
          )}
        </tbody>
      </Table>
    </Card>
  );
}
