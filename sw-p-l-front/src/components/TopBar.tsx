"use client";

import PeriodSwitcher from "./PeriodSwitcher";
import MaskToggle from "./MaskToggle";
import { NAV_ITEMS } from "@/lib/constants";
import { useCompanyPath } from "@/lib/use-company-slug";

// Écrans dont les chiffres dépendent de la période sélectionnée.
const PERIOD_AWARE_PREFIXES = ["/", "/ressources", "/saisie", "/pnl"];
// La saisie porte sur un mois donné : proposer un cumul annuel n'aurait aucun
// sens, on n'y affiche que la navigation.
const MONTH_ONLY_PREFIXES = ["/saisie"];

export default function TopBar() {
  // Chemin sans le segment de société : NAV_ITEMS et les préfixes ci-dessus
  // sont exprimés relativement à une société.
  const pathname = useCompanyPath();

  const current = NAV_ITEMS.find((item) => (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)));
  const title = current?.label ?? "Cabinet P&L";
  const matches = (p: string) => (p === "/" ? pathname === "/" : pathname.startsWith(p));
  const showSwitcher = PERIOD_AWARE_PREFIXES.some(matches);
  const monthOnly = MONTH_ONLY_PREFIXES.some(matches);
  // Sur une fiche collaborateur, le titre de section seul est trompeur : on
  // signale qu'on est descendu d'un niveau.
  const isDetail = /^\/ressources\/[^/]+$/.test(pathname);

  return (
    <header className="h-16 shrink-0 border-b border-ink-600 bg-ink-950 flex items-center justify-between gap-4 px-8">
      <nav aria-label="Fil d'ariane" className="flex items-center gap-2 min-w-0">
        <span className={isDetail ? "text-sm text-mist-400 truncate" : "text-sm font-semibold text-mist-50 truncate"}>
          {title}
        </span>
        {isDetail && (
          <>
            <span className="text-mist-400" aria-hidden>
              /
            </span>
            <span className="text-sm font-semibold text-mist-50 truncate">Fiche collaborateur</span>
          </>
        )}
      </nav>
      <div className="flex items-center gap-3">
        {showSwitcher && <PeriodSwitcher showViewToggle={!monthOnly && !isDetail} />}
        {/* Disponible sur tous les écrans, y compris ceux sans sélecteur de
            période : les salaires sont visibles aussi dans Paramètres. */}
        <MaskToggle />
      </div>
    </header>
  );
}
