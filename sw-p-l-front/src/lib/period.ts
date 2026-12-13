import { currentMonth, formatMonthLabel } from "./format";

// ---------------------------------------------------------------------------
// Période d'analyse — mensuelle ou annuelle.
//
// Deux paramètres d'URL suffisent, et ils sont volontairement indépendants :
//   month=2026-08  → le mois d'ancrage, conservé même en vue annuelle
//   view=annuel    → on agrège les mois de l'année de ce mois d'ancrage
//
// Garder `month` en vue annuelle permet de rebasculer en mensuel et de
// retomber sur le mois qu'on regardait avant, sans le perdre.
//
// Toute page qui affiche des chiffres passe par ici : c'est le seul endroit
// qui décide quels mois entrent dans un calcul.
// ---------------------------------------------------------------------------

export type PeriodView = "mensuel" | "annuel";

export interface Period {
  view: PeriodView;
  /** Mois d'ancrage ("2026-08"), toujours renseigné. */
  month: string;
  /** Année d'ancrage ("2026"). */
  year: string;
  /** Mois couverts par le calcul : 1 en mensuel, 1 à 12 en annuel. */
  months: string[];
  /** Libellé court, pour les titres : "Août 2026" ou "2026". */
  label: string;
  /**
   * Libellé long, pour les sous-titres. En annuel sur l'année en cours, il
   * précise que le chiffre est un cumul à date et non l'année complète.
   */
  longLabel: string;
  /** false quand l'année en cours est tronquée au mois écoulé. */
  complete: boolean;
}

export interface PeriodParams {
  month?: string;
  view?: string;
}

function monthsOfYear(year: string, upTo?: string): string[] {
  const all = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
  return upTo ? all.filter((m) => m <= upTo) : all;
}

export function resolvePeriod(params: PeriodParams): Period {
  const month = params.month || currentMonth();
  const year = month.slice(0, 4);
  const view: PeriodView = params.view === "annuel" ? "annuel" : "mensuel";

  if (view === "mensuel") {
    const label = formatMonthLabel(month);
    return { view, month, year, months: [month], label, longLabel: label, complete: true };
  }

  // Année en cours : on s'arrête au mois écoulé. Additionner des mois futurs
  // encore vides ne changerait pas les totaux, mais écraserait le graphique de
  // tendance et les comparaisons meilleur/pire mois avec des points à zéro.
  const nowYear = currentMonth().slice(0, 4);
  const truncated = year === nowYear;
  const months = monthsOfYear(year, truncated ? currentMonth() : undefined);
  const lastLabel = formatMonthLabel(months[months.length - 1] ?? `${year}-01`).split(" ")[0].toLowerCase();

  return {
    view,
    month,
    year,
    months,
    label: year,
    longLabel: truncated ? `${year}, cumul de janvier à ${lastLabel}` : `année ${year}`,
    complete: !truncated,
  };
}

/**
 * Reconstruit la query string d'une période. Utilisé par tous les liens
 * internes pour que le choix mois/année suive l'utilisateur d'un écran à
 * l'autre au lieu de se réinitialiser à chaque navigation.
 */
export function periodQuery(period: Pick<Period, "month" | "view">): string {
  const usp = new URLSearchParams({ month: period.month });
  if (period.view === "annuel") usp.set("view", "annuel");
  return usp.toString();
}
