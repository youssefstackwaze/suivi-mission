"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { clsx } from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { currentMonth, formatMonthLabel, shiftMonth } from "@/lib/format";
import { resolvePeriod, type PeriodView } from "@/lib/period";

export function useSelectedMonth(): string {
  const searchParams = useSearchParams();
  return searchParams.get("month") || currentMonth();
}

const VIEWS: { key: PeriodView; label: string }[] = [
  { key: "mensuel", label: "Mois" },
  { key: "annuel", label: "Année" },
];

/**
 * Contrôle unique de la période analysée. `showViewToggle={false}` sur les
 * écrans qui n'ont de sens qu'au mois (la saisie) : la navigation reste, la
 * bascule disparaît.
 */
export default function PeriodSwitcher({ showViewToggle = true }: { showViewToggle?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const period = resolvePeriod({
    month: searchParams.get("month") ?? undefined,
    view: searchParams.get("view") ?? undefined,
  });

  function push(month: string, view: PeriodView) {
    const usp = new URLSearchParams(searchParams.toString());
    usp.set("month", month);
    if (view === "annuel") usp.set("view", "annuel");
    else usp.delete("view");
    router.push(`${pathname}?${usp.toString()}`);
  }

  // En vue annuelle, les flèches déplacent l'année entière — mais le mois
  // d'ancrage est conservé, pour retomber sur le même mois en rebasculant.
  function step(delta: number) {
    push(shiftMonth(period.month, period.view === "annuel" ? delta * 12 : delta), period.view);
  }

  const isCurrent =
    period.view === "annuel"
      ? period.year === currentMonth().slice(0, 4)
      : period.month === currentMonth();

  return (
    <div className="flex items-center gap-2 shrink-0">
      {showViewToggle && (
        <div className="flex gap-0.5 bg-ink-900 border border-ink-600 rounded-lg p-0.5">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              onClick={() => push(period.month, v.key)}
              aria-pressed={period.view === v.key}
              className={clsx(
                "h-7 px-2.5 rounded-[0.3125rem] text-13 font-medium transition-colors",
                "focus-visible:outline-none focus-visible:shadow-focus",
                period.view === v.key ? "bg-ink-800 text-mist-50 shadow-card" : "text-mist-400 hover:text-mist-100"
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center bg-ink-800 border border-ink-600 rounded-lg shadow-card overflow-hidden">
        <button
          aria-label={period.view === "annuel" ? "Année précédente" : "Mois précédent"}
          onClick={() => step(-1)}
          className="h-8 w-8 grid place-items-center text-mist-400 hover:bg-ink-700 hover:text-mist-100 transition-colors focus-visible:outline-none focus-visible:shadow-focus"
        >
          <ChevronLeft size={16} />
        </button>
        <span
          className={clsx(
            "px-3 text-13 font-medium text-mist-50 tabular text-center border-x border-ink-600 h-8 leading-8",
            period.view === "annuel" ? "min-w-[5rem]" : "min-w-[8.5rem]"
          )}
        >
          {period.view === "annuel" ? period.year : formatMonthLabel(period.month)}
        </span>
        <button
          aria-label={period.view === "annuel" ? "Année suivante" : "Mois suivant"}
          onClick={() => step(1)}
          className="h-8 w-8 grid place-items-center text-mist-400 hover:bg-ink-700 hover:text-mist-100 transition-colors focus-visible:outline-none focus-visible:shadow-focus"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {!isCurrent && (
        <button
          onClick={() => push(currentMonth(), period.view)}
          className="h-8 px-2.5 text-13 font-medium rounded-lg text-signal-300 hover:bg-signal-500/10 transition-colors focus-visible:outline-none focus-visible:shadow-focus"
        >
          Aujourd'hui
        </button>
      )}
    </div>
  );
}
