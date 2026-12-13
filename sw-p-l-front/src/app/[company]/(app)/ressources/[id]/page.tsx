import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { currentMonth } from "@/lib/format";
import { getCollaboratorById, getCollaboratorHistory, getAnnualDaysConsumption, getCollaboratorMonthSummaries } from "@/lib/data";
import { getTenant } from "@/lib/tenant";
import { Badge } from "@/components/ui";
import CollaboratorTabs from "@/components/ressources/CollaboratorTabs";
import AccessDenied from "@/components/AccessDenied";
import RevealGate from "@/components/RevealGate";
import { canRevealAmounts } from "@/lib/reveal";
import { requireFeature } from "@/lib/permissions";
import { FEATURE_KEYS, FEATURE_LABEL } from "@/lib/constants";

export default async function CollaboratorDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { month?: string; view?: string; from?: string };
}) {
  // La garde passe avant toute lecture, y compris le notFound() : sinon un
  // utilisateur non autorisé distingue un id existant (200) d'un id inconnu
  // (404) et peut énumérer les collaborateurs.
  const { allowed } = await requireFeature(FEATURE_KEYS.RESSOURCES);
  if (!allowed) return <AccessDenied feature={FEATURE_LABEL[FEATURE_KEYS.RESSOURCES]} />;

  // Verrou financier : on sort AVANT de calculer quoi que ce soit. Les
  // montants ne doivent pas exister dans la réponse, pas seulement être
  // masqués à l'affichage.
  if (!(await canRevealAmounts())) return <RevealGate what="La fiche financière de ce collaborateur" />;

  const { slug, db: prisma } = await getTenant();

  const collaborator = await getCollaboratorById(params.id);
  if (!collaborator) notFound();
  const month = searchParams.month || currentMonth();

  const [history, daysConsumption, summaries, rhEvents, suiviEvents] = await Promise.all([
    getCollaboratorHistory(params.id),
    getAnnualDaysConsumption(params.id, month),
    getCollaboratorMonthSummaries(month),
    prisma.collaboratorEvent.findMany({ where: { collaboratorId: params.id, category: "RH" }, orderBy: { date: "asc" } }),
    prisma.collaboratorEvent.findMany({ where: { collaboratorId: params.id, category: "SUIVI_MISSION" }, orderBy: { date: "desc" } }),
  ]);

  const current = summaries.find((s) => s.collaboratorId === params.id);

  // Le retour renvoie à l'écran d'où l'on vient (`from`), pas systématiquement
  // aux ressources : on arrive aussi ici depuis la saisie du mois. La période
  // consultée est reconduite pour ne pas retomber sur le mois courant.
  const fromSaisie = searchParams.from === "saisie";
  const backParams = new URLSearchParams();
  if (searchParams.month) backParams.set("month", searchParams.month);
  // La saisie est mensuelle par nature : on n'y reconduit pas la vue annuelle.
  if (!fromSaisie && searchParams.view === "annuel") backParams.set("view", "annuel");
  const backQuery = backParams.toString();
  const backHref = `/${slug}${fromSaisie ? "/saisie" : "/ressources"}${backQuery ? `?${backQuery}` : ""}`;
  const backLabel = fromSaisie ? "Retour à la saisie du mois" : "Retour aux ressources";

  return (
    <div className="space-y-6">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-13 text-mist-400 hover:text-mist-100 transition-colors"
      >
        <ArrowLeft size={15} /> {backLabel}
      </Link>

      <div className="flex items-center gap-3.5">
        <span className="h-11 w-11 shrink-0 rounded-full bg-ink-700 text-mist-200 grid place-items-center text-sm font-semibold">
          {collaborator.name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((p) => p[0]?.toUpperCase() ?? "")
            .join("")}
        </span>
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-mist-50 truncate">{collaborator.name}</h1>
          <div className="mt-1">
            <Badge tone={collaborator.active ? "positive" : "neutral"}>
              {collaborator.active ? "Actif" : "Inactif"}
            </Badge>
          </div>
        </div>
      </div>

      <CollaboratorTabs
        collaboratorId={params.id}
        month={month}
        current={current}
        history={history}
        daysConsumption={daysConsumption}
        rhEvents={JSON.parse(JSON.stringify(rhEvents))}
        suiviEvents={JSON.parse(JSON.stringify(suiviEvents))}
      />
    </div>
  );
}
