import { formatEUR, formatPct, monthsBetween, shiftMonth, formatMonthLabel } from "@/lib/format";
import { getEarliestMonth, getCollaboratorSummaries, getPnlForPeriod, getPnlSeries, getInterco, findBestWorstMonth } from "@/lib/data";
import { resolvePeriod, periodQuery } from "@/lib/period";
import { StatCard, Card, CardHeader, PageHeader, EmptyState, Badge, Dot, MeterBar } from "@/components/ui";
import TrendChart from "@/components/TrendChart";
import AccessDenied from "@/components/AccessDenied";
import RevealGate from "@/components/RevealGate";
import { canRevealAmounts } from "@/lib/reveal";
import Link from "next/link";
import { ArrowRight, LineChart, TrendingDown, TrendingUp } from "lucide-react";
import { requireFeature } from "@/lib/permissions";
import { getTenant } from "@/lib/tenant";
import { FEATURE_KEYS, FEATURE_LABEL } from "@/lib/constants";

export default async function DashboardPage({ searchParams }: { searchParams: { month?: string; view?: string } }) {
  const { allowed } = await requireFeature(FEATURE_KEYS.DASHBOARD);
  if (!allowed) return <AccessDenied feature={FEATURE_LABEL[FEATURE_KEYS.DASHBOARD]} />;

  // Verrou financier : on sort AVANT de calculer quoi que ce soit. Les
  // montants ne doivent pas exister dans la réponse, pas seulement être
  // masqués à l'affichage.
  if (!(await canRevealAmounts())) return <RevealGate what="Les chiffres du tableau de bord" />;

  const { slug } = await getTenant();

  const period = resolvePeriod(searchParams);
  const earliest = await getEarliestMonth();

  if (!earliest) {
    return (
      <EmptyState
        icon={<LineChart size={18} />}
        title="Aucune donnée pour l'instant"
        description="Commence par ajouter tes collaborateurs et saisir la production du mois pour voir ton P&L prendre vie ici."
        action={
          <Link
            href={`/${slug}/saisie`}
            className="inline-flex items-center gap-1.5 text-signal-400 text-sm font-medium hover:underline"
          >
            Aller à la saisie du mois <ArrowRight size={14} />
          </Link>
        }
      />
    );
  }

  // Les indicateurs portent sur la période choisie ; le graphique, lui, garde
  // toujours une profondeur de lecture. En mensuel il montre les 12 mois qui
  // précèdent, en annuel les mois de l'année analysée.
  const trendMonths =
    period.view === "annuel"
      ? period.months
      : monthsBetween(
          monthsBetween(shiftMonth(period.month, -11), period.month).find((m) => m >= earliest) || earliest,
          period.month
        );

  const [{ pnl, series }, summaries, interco] = await Promise.all([
    getPnlForPeriod(period.months),
    getCollaboratorSummaries(period.months),
    getInterco(period.months),
  ]);

  // En annuel, la série de la période est déjà celle du graphique : inutile de
  // la recalculer.
  const trendSeries = period.view === "annuel" ? series : await getPnlSeries(trendMonths);

  const totalCa = pnl.chiffreAffaireOperationnel;
  const coutInterco = interco.reduce((a, i) => a + i.cout, 0);
  const { best, worst } = findBestWorstMonth(trendSeries);
  const topCollabs = [...summaries].sort((a, b) => b.ca - a.ca);
  const query = periodQuery(period);

  const coutRows = [
    { label: "Salaires (fixe)", value: pnl.salairesFixeDirect },
    { label: "Salaires (variable)", value: pnl.salairesVariableDirect },
    { label: "Charges sociales", value: pnl.chargesSocialesDirect },
    { label: "Sous-traitance", value: pnl.sousTraitanceFreelance },
    { label: "Provisions congés + RTT", value: pnl.provisionCongesPayes + pnl.provisionRtt },
    {
      label: "Autres charges directes",
      value:
        pnl.autresDepenses + pnl.loyersEtChargesLocatives + pnl.depensesCommunication +
        pnl.honorairesRecrutement + pnl.depensesVehicules + pnl.depensesFormation + pnl.autresCouts + pnl.impotsTaxesOfii,
    },
  ];

  const periodSuffix = period.view === "annuel" ? " sur la période" : " du mois";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Vue consolidée — ${period.longLabel}.`}
        actions={
          <Link
            href={`/${slug}/pnl?${query}`}
            className="inline-flex items-center gap-1.5 text-13 font-medium text-signal-400 hover:underline"
          >
            Ouvrir le P&L détaillé <ArrowRight size={14} />
          </Link>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatCard label="Chiffre d'affaires" value={formatEUR(pnl.chiffreAffaireOperationnel)} sub={`CA opérationnel${periodSuffix}`} />
        <StatCard
          label="Marge op."
          value={formatEUR(pnl.margeOperationnelle)}
          sub={formatPct(pnl.tauxMargeOperationnelle) + " du CA"}
          tone={pnl.margeOperationnelle >= 0 ? "positive" : "negative"}
        />
        <StatCard label="EBITDA" value={formatEUR(pnl.ebitda)} sub={formatPct(pnl.tauxEbitda) + " du CA"} tone={pnl.ebitda >= 0 ? "positive" : "negative"} />
        <StatCard
          label="Résultat net"
          value={formatEUR(pnl.resultatNet)}
          sub={formatPct(pnl.tauxResultatNet) + " du CA"}
          tone={pnl.resultatNet >= 0 ? "positive" : "negative"}
        />
        <StatCard
          label="Coût interco"
          value={formatEUR(coutInterco)}
          sub={interco.length ? `${interco.length} ressource(s) sans mission` : "Aucune ressource sans mission"}
          tone={coutInterco > 0 ? "negative" : "neutral"}
        />
      </div>

      <Card padded={false}>
        <CardHeader
          bordered
          title={period.view === "annuel" ? `Tendance — ${period.year}` : "Tendance sur 12 mois"}
          description="CA, EBITDA et résultat net, mois par mois."
          action={
            <div className="hidden sm:flex items-center gap-4 text-xs text-mist-400">
              <span className="flex items-center gap-1.5"><Dot className="bg-signal-500" /> CA</span>
              <span className="flex items-center gap-1.5"><Dot className="bg-positive-400" /> EBITDA</span>
              <span className="flex items-center gap-1.5"><Dot className="bg-mist-200" /> Résultat net</span>
            </div>
          }
        />
        <div className="p-5 pt-4">
          <TrendChart series={trendSeries} />
        </div>
      </Card>

      {best && worst && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Card className="flex items-center gap-3.5">
            <span className="h-9 w-9 shrink-0 rounded-lg bg-positive-500/10 text-positive-400 grid place-items-center">
              <TrendingUp size={17} />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-mist-400">Meilleur mois — EBITDA</p>
              <p className="text-mist-50 font-medium truncate">
                {formatMonthLabel(best.month)}{" "}
                <span className="text-positive-400 font-mono tabular">{formatEUR(best.ebitda)}</span>
              </p>
            </div>
          </Card>
          <Card className="flex items-center gap-3.5">
            <span className="h-9 w-9 shrink-0 rounded-lg bg-negative-500/10 text-negative-400 grid place-items-center">
              <TrendingDown size={17} />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-mist-400">Mois le plus faible — EBITDA</p>
              <p className="text-mist-50 font-medium truncate">
                {formatMonthLabel(worst.month)}{" "}
                <span className="text-negative-400 font-mono tabular">{formatEUR(worst.ebitda)}</span>
              </p>
            </div>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
        <Card padded={false}>
          <CardHeader
            bordered
            title="Top collaborateurs"
            description={period.view === "annuel" ? "Part du CA cumulé sur la période." : "Part du CA du mois."}
            action={
              <Link href={`/${slug}/ressources?${query}`} className="text-13 font-medium text-signal-400 hover:underline">
                Voir tout
              </Link>
            }
          />
          <div className="divide-y divide-ink-600">
            {topCollabs.length === 0 && (
              <p className="px-5 py-6 text-sm text-mist-400">Pas de production saisie sur cette période.</p>
            )}
            {topCollabs.slice(0, 6).map((c) => {
              const share = totalCa ? c.ca / totalCa : 0;
              return (
                <div key={c.collaboratorId} className="px-5 py-2.5 flex items-center justify-between gap-3">
                  <p className="text-13 font-medium text-mist-100 truncate">{c.name}</p>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-13 tabular font-mono text-mist-200">{formatEUR(c.ca)}</span>
                    <Badge tone="signal">{formatPct(share)}</Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card padded={false}>
          <CardHeader bordered title="Répartition du coût direct" description="Poids de chaque poste dans le coût direct." />
          <div className="p-5 space-y-3">
            {coutRows.map((row) => (
              <div key={row.label}>
                <div className="flex justify-between items-baseline text-13 mb-1.5">
                  <span className="text-mist-300 truncate pr-3">{row.label}</span>
                  <span className="text-mist-100 tabular font-mono shrink-0">{formatEUR(row.value)}</span>
                </div>
                <MeterBar value={pnl.coutDirect ? row.value / pnl.coutDirect : 0} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
