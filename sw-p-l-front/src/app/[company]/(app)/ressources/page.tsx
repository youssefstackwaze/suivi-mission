import Link from "next/link";
import { formatEUR, formatPct } from "@/lib/format";
import { getAllCollaborators, getCollaboratorSummaries, getInterco, getPivotByType, getPivotByClient, getJoursOuvresAnnuel } from "@/lib/data";
import { resolvePeriod, periodQuery } from "@/lib/period";
import { StatCard, EmptyState, PageHeader } from "@/components/ui";
import { ArrowRight, UsersRound } from "lucide-react";
import AccessDenied from "@/components/AccessDenied";
import RevealGate from "@/components/RevealGate";
import { canRevealAmounts } from "@/lib/reveal";
import { requireFeature } from "@/lib/permissions";
import { getTenant } from "@/lib/tenant";
import { FEATURE_KEYS, FEATURE_LABEL } from "@/lib/constants";
import ResourceTable from "@/components/ResourceTable";
import PivotView from "@/components/PivotView";

export default async function RessourcesPage({ searchParams }: { searchParams: { month?: string; view?: string } }) {
  const { allowed } = await requireFeature(FEATURE_KEYS.RESSOURCES);
  if (!allowed) return <AccessDenied feature={FEATURE_LABEL[FEATURE_KEYS.RESSOURCES]} />;

  // Verrou financier : on sort AVANT de calculer quoi que ce soit. Les
  // montants ne doivent pas exister dans la réponse, pas seulement être
  // masqués à l'affichage.
  if (!(await canRevealAmounts())) return <RevealGate what="Le CA, les coûts et les marges" />;

  const { slug } = await getTenant();

  const period = resolvePeriod(searchParams);
  const [collaborators, summaries, interco, pivotType, pivotClient, joursOuvresAnnuel] = await Promise.all([
    getAllCollaborators(),
    getCollaboratorSummaries(period.months),
    getInterco(period.months),
    getPivotByType(period.months),
    getPivotByClient(period.months),
    getJoursOuvresAnnuel(),
  ]);

  const totalCa = summaries.reduce((a, s) => a + s.ca, 0);
  const totalCout = summaries.reduce((a, s) => a + s.cout, 0);
  const coutInterco = interco.reduce((a, i) => a + i.cout, 0);
  const pctCout = totalCa > 0 ? totalCout / totalCa : 0;
  const pctInterco = totalCa > 0 ? coutInterco / totalCa : 0;

  if (collaborators.length === 0) {
    return (
      <EmptyState
        icon={<UsersRound size={18} />}
        title="Aucun collaborateur enregistré"
        description="Ajoute ton équipe depuis l'écran de saisie pour commencer à suivre leur production mensuelle."
        action={
          <Link href={`/${slug}/saisie`} className="inline-flex items-center gap-1.5 text-signal-400 text-sm font-medium hover:underline">
            Ajouter un collaborateur <ArrowRight size={14} />
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ressources"
        description={`Production et coût de l'équipe — ${period.longLabel}.`}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label={period.view === "annuel" ? "CA généré sur la période" : "CA généré ce mois"}
          value={formatEUR(totalCa)}
          sub={`${summaries.length} collaborateur(s)`}
        />
        <StatCard
          label="Coût total équipe"
          value={formatEUR(totalCout)}
          sub={totalCa > 0 ? `${formatPct(pctCout)} du CA — coût direct chargé` : "Coût direct chargé"}
        />
        <StatCard
          label="Coût interco"
          value={formatEUR(coutInterco)}
          sub={
            totalCa > 0
              ? `${formatPct(pctInterco)} du CA — ${interco.length} ressource(s) sans mission`
              : `${interco.length} ressource(s) sans mission`
          }
          tone={coutInterco > 0 ? "negative" : "neutral"}
        />
        <StatCard label="Jours ouvrés annuel" value={`${joursOuvresAnnuel} j`} sub="Modifiable dans Paramètres" />
      </div>

      <ResourceTable summaries={summaries} totalCa={totalCa} periodQuery={periodQuery(period)} />
      <PivotView byType={pivotType} byClient={pivotClient} totalCa={totalCa} periodLabel={period.longLabel} />
    </div>
  );
}
