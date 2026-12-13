"use client";

import { useState, useTransition, Fragment } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { ChevronDown, ChevronRight, Edit3, Sigma } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { formatEUR, formatPct, formatMonthLabel } from "@/lib/format";
import { setPnlOverride, clearPnlOverride } from "@/lib/actions";
import { PNL_FLOW } from "@/lib/pnl-rows";
import PnlExportPanel from "./PnlExportPanel";
import type { PnlResult } from "@/lib/pnl-engine";

function val(pnl: PnlResult, key: keyof PnlResult): number {
  return pnl[key] as unknown as number;
}
function isRateKey(key: string) {
  return key.toLowerCase().startsWith("taux");
}
function fmt(pnl: PnlResult, key: keyof PnlResult) {
  return isRateKey(String(key)) ? formatPct(val(pnl, key)) : formatEUR(val(pnl, key));
}

function SourceIcon({ overridden }: { overridden: boolean }) {
  return overridden ? (
    <Edit3 size={12} className="text-warn-500 shrink-0" aria-label="Correction manuelle appliquée" />
  ) : (
    <Sigma size={12} className="text-mist-400 shrink-0" aria-label="Valeur calculée automatiquement" />
  );
}

export default function PnlExplorer({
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
  const router = useRouter();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [pending, startTransition] = useTransition();

  function toggle(key: string) {
    setExpanded((e) => ({ ...e, [key]: !e[key] }));
  }

  function onOverrideChange(m: string, lineKey: string, raw: string) {
    startTransition(async () => {
      if (raw.trim() === "") await clearPnlOverride(m, lineKey);
      else await setPnlOverride(m, lineKey, Number(raw));
      router.refresh();
    });
  }
  function onRevert(m: string, lineKey: string) {
    startTransition(async () => {
      await clearPnlOverride(m, lineKey);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* La période se choisit dans la barre du haut, commune à tous les
          écrans — pas de sélecteur en double ici. */}
      <PageHeader
        title="P&L final"
        description={
          view === "mensuel"
            ? `Compte de résultat de ${formatMonthLabel(month).toLowerCase()}.`
            : `Compte de résultat mois par mois sur ${month.slice(0, 4)}.`
        }
      />

      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mist-400">
        <span className="inline-flex items-center gap-1.5">
          <Sigma size={12} /> valeur calculée
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Edit3 size={12} className="text-warn-500" /> correction manuelle
        </span>
        <span>Clique sur une ligne en gras pour déplier son détail.</span>
      </p>

      {view === "mensuel" && monthly && (
        <MensuelTable pnl={monthly} month={month} expanded={expanded} toggle={toggle} onOverrideChange={onOverrideChange} pending={pending} />
      )}
      {view === "annuel" && yearly && (
        <AnnuelTable series={yearly} expanded={expanded} toggle={toggle} onRevert={onRevert} />
      )}

      <PnlExportPanel view={view} month={month} monthly={monthly} yearly={yearly} />
    </div>
  );
}

function MensuelTable({
  pnl,
  month,
  expanded,
  toggle,
  onOverrideChange,
  pending,
}: {
  pnl: PnlResult;
  month: string;
  expanded: Record<string, boolean>;
  toggle: (k: string) => void;
  onOverrideChange: (m: string, lineKey: string, raw: string) => void;
  pending: boolean;
}) {
  return (
    <Card padded={false} className="overflow-hidden">
      <table className="w-full text-sm">
        <tbody>
          {PNL_FLOW.map((row, i) => {
            if (row.kind === "group") {
              const open = !!expanded[row.groupKey];
              return (
                <Fragment key={row.groupKey}>
                  <tr
                    onClick={() => toggle(row.groupKey)}
                    className="cursor-pointer border-t border-ink-600 bg-ink-900 hover:bg-ink-700 transition-colors"
                  >
                    <td className="px-5 py-2.5 text-13 font-semibold text-mist-50">
                      <span className="inline-flex items-center gap-1.5">
                        {open ? (
                          <ChevronDown size={14} className="text-mist-400" />
                        ) : (
                          <ChevronRight size={14} className="text-mist-400" />
                        )}
                        {row.label}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-right text-13 font-semibold font-mono tabular text-mist-50">
                      {formatEUR(val(pnl, row.totalKey))}
                    </td>
                    <td className="w-32" />
                  </tr>
                  {open &&
                    row.detail.map((d, j) => (
                      <tr key={`${row.groupKey}-${j}`} className="border-t border-ink-600/70">
                        <td className={clsx("py-1.5 pr-5 text-13 text-mist-300", "indent" in d && d.indent ? "pl-14" : "pl-11")}>
                          <span className="inline-flex items-start gap-1.5">
                            {d.kind === "editable" ? (
                              <SourceIcon overridden={!!pnl.overridden[d.lineKey]} />
                            ) : (
                              <Sigma size={12} className="text-mist-400 shrink-0 mt-0.5" />
                            )}
                            <span>
                              {d.label}
                              {d.kind === "editable" && pnl.overridden[d.lineKey] && (
                                <span className="block text-xs text-warn-500 mt-0.5">
                                  Correction appliquée — calcul auto : {formatEUR(pnl.calculatedRaw[d.lineKey])}
                                </span>
                              )}
                            </span>
                          </span>
                        </td>
                        <td className="px-5 py-1.5 text-right text-13 font-mono tabular text-mist-200">
                          {d.kind === "rateDetail" ? formatPct(val(pnl, d.valueKey)) : formatEUR(val(pnl, d.valueKey))}
                        </td>
                        {d.kind === "editable" ? (
                          <td className="pr-5 py-1.5 w-32" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="number"
                              placeholder="corriger"
                              defaultValue={pnl.overridden[d.lineKey] ? val(pnl, d.valueKey) : ""}
                              disabled={pending}
                              onBlur={(e) => onOverrideChange(month, d.lineKey, e.target.value)}
                              className="w-full h-7 bg-ink-800 border border-ink-600 rounded-md px-2 text-xs text-mist-50 text-right font-mono tabular outline-none transition-[border-color,box-shadow] hover:border-ink-500 focus:border-signal-500 focus:shadow-focus disabled:bg-ink-900"
                            />
                          </td>
                        ) : (
                          <td className="w-32" />
                        )}
                      </tr>
                    ))}
                </Fragment>
              );
            }
            const isRate = row.kind === "rate";
            const isHighlight = row.kind === "highlight";
            const value = val(pnl, row.valueKey);
            return (
              <tr
                key={i}
                className={clsx(
                  "border-t border-ink-600",
                  // Les soldes intermédiaires portent un filet indigo à gauche :
                  // ils structurent la lecture sans ajouter d'aplat coloré.
                  isHighlight && "bg-signal-500/[0.04] shadow-[inset_3px_0_0_0_theme(colors.signal.500)]"
                )}
              >
                <td
                  className={clsx(
                    "px-5",
                    isRate ? "py-1 text-xs text-mist-400" : isHighlight ? "py-3 text-sm font-semibold text-mist-50" : "py-2 text-13 text-mist-200"
                  )}
                >
                  {row.label}
                </td>
                <td
                  colSpan={2}
                  className={clsx(
                    "px-5 text-right font-mono tabular",
                    isRate
                      ? "py-1 text-xs text-mist-400"
                      : isHighlight
                        ? clsx("py-3 text-base font-semibold", value >= 0 ? "text-positive-400" : "text-negative-400")
                        : "py-2 text-13 text-mist-100"
                  )}
                >
                  {fmt(pnl, row.valueKey)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

function AnnuelTable({
  series,
  expanded,
  toggle,
  onRevert,
}: {
  series: PnlResult[];
  expanded: Record<string, boolean>;
  toggle: (k: string) => void;
  onRevert: (m: string, lineKey: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Card padded={false} className="overflow-x-auto">
        <table className="border-collapse text-sm min-w-full">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-ink-900 border-b border-r border-ink-600 text-left px-4 py-2.5 text-xs font-medium uppercase tracking-[0.04em] text-mist-400 min-w-[13rem]">
                Ligne
              </th>
              {series.map((p) => (
                <th
                  key={p.month}
                  className="bg-ink-900 border-b border-ink-600 px-2.5 py-2.5 text-right text-xs font-medium uppercase tracking-[0.04em] text-mist-400 min-w-[4.25rem]"
                >
                  {formatMonthLabel(p.month).slice(0, 3)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PNL_FLOW.map((row, i) => {
              if (row.kind === "group") {
                const open = !!expanded[row.groupKey];
                return (
                  <Fragment key={row.groupKey}>
                    <tr
                      onClick={() => toggle(row.groupKey)}
                      className="cursor-pointer border-t border-ink-600 bg-ink-900 hover:bg-ink-700 transition-colors"
                    >
                      <td className="sticky left-0 z-10 bg-ink-900 border-r border-ink-600 px-4 py-2 text-13 font-semibold text-mist-50">
                        <span className="inline-flex items-center gap-1.5">
                          {open ? (
                            <ChevronDown size={13} className="text-mist-400" />
                          ) : (
                            <ChevronRight size={13} className="text-mist-400" />
                          )}
                          {row.label}
                        </span>
                      </td>
                      {series.map((p) => (
                        <td key={p.month} className="px-2.5 py-2 text-right text-xs font-mono tabular text-mist-100">
                          {Math.round(val(p, row.totalKey) / 1000)}k
                        </td>
                      ))}
                    </tr>
                    {open &&
                      row.detail
                        .filter((d) => d.kind !== "rateDetail")
                        .map((d, j) => (
                          <tr key={`${row.groupKey}-${j}`} className="border-t border-ink-600/70">
                            <td className="sticky left-0 z-10 bg-ink-800 border-r border-ink-600 px-4 py-1.5 pl-10 text-xs text-mist-300">
                              {d.label}
                            </td>
                            {series.map((p) => {
                              const overridden = d.kind === "editable" && !!p.overridden[d.lineKey];
                              return (
                                <td
                                  key={p.month}
                                  onClick={() => d.kind === "editable" && overridden && onRevert(p.month, d.lineKey)}
                                  title={overridden ? `Corrigé — cliquer pour revenir au calcul auto (${formatEUR(p.calculatedRaw[d.lineKey])})` : ""}
                                  className={clsx(
                                    "px-2.5 py-1.5 text-right text-xs font-mono tabular",
                                    overridden
                                      ? "bg-warn-500/10 text-warn-500 cursor-pointer hover:bg-warn-500/20 transition-colors"
                                      : "text-mist-300"
                                  )}
                                >
                                  {overridden && "✎ "}
                                  {Math.round(val(p, d.valueKey) / 1000)}k
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                  </Fragment>
                );
              }
              const isHighlight = row.kind === "highlight";
              return (
                <tr
                  key={i}
                  className={clsx("border-t border-ink-600", isHighlight && "bg-signal-500/[0.04]")}
                >
                  <td
                    className={clsx(
                      "sticky left-0 z-10 border-r border-ink-600 px-4 py-1.5 text-xs",
                      isHighlight ? "bg-[#F7F8FE] font-semibold text-mist-50" : "bg-ink-800 text-mist-300"
                    )}
                  >
                    {row.label}
                  </td>
                  {series.map((p) => (
                    <td
                      key={p.month}
                      className={clsx(
                        "px-2.5 py-1.5 text-right text-xs font-mono tabular",
                        row.kind === "rate" ? "text-mist-400" : isHighlight ? "font-semibold text-mist-50" : "text-mist-100"
                      )}
                    >
                      {row.kind === "rate" ? formatPct(val(p, row.valueKey)) : `${Math.round(val(p, row.valueKey) / 1000)}k`}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <p className="text-xs text-mist-400">
        Les cellules ambre <Edit3 size={11} className="inline text-warn-500" /> ont reçu une correction manuelle en vue
        mensuelle — clique dessus pour l'annuler. Montants en milliers d'euros.
      </p>
    </div>
  );
}
