import { currentMonth } from "@/lib/format";
import { getPnlForMonth, getPnlSeries } from "@/lib/data";
import AccessDenied from "@/components/AccessDenied";
import RevealGate from "@/components/RevealGate";
import { canRevealAmounts } from "@/lib/reveal";
import { requireFeature } from "@/lib/permissions";
import { FEATURE_KEYS, FEATURE_LABEL } from "@/lib/constants";
import PnlExplorer from "@/components/pnl/PnlExplorer";

export default async function PnlPage({ searchParams }: { searchParams: { month?: string; view?: string } }) {
  const { allowed } = await requireFeature(FEATURE_KEYS.PNL);
  if (!allowed) return <AccessDenied feature={FEATURE_LABEL[FEATURE_KEYS.PNL]} />;

  // Verrou financier : on sort AVANT de calculer quoi que ce soit. Les
  // montants ne doivent pas exister dans la réponse, pas seulement être
  // masqués à l'affichage.
  if (!(await canRevealAmounts())) return <RevealGate what="Le compte de résultat" />;

  const month = searchParams.month || currentMonth();
  const view = searchParams.view === "annuel" ? "annuel" : "mensuel";
  const year = month.slice(0, 4);

  if (view === "mensuel") {
    const pnl = await getPnlForMonth(month);
    return <PnlExplorer view="mensuel" month={month} monthly={pnl} />;
  }

  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
  const series = await getPnlSeries(months);
  return <PnlExplorer view="annuel" month={month} yearly={series} />;
}
