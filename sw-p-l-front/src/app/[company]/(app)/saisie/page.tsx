import { currentMonth, formatMonthLabel } from "@/lib/format";
import { getAllCollaborators, getMonthlyContracts } from "@/lib/data";
import { tenantDb } from "@/lib/tenant";
import { PageHeader } from "@/components/ui";
import SaisieTabs from "@/components/saisie/SaisieTabs";
import AccessDenied from "@/components/AccessDenied";
import RevealGate from "@/components/RevealGate";
import { canRevealAmounts } from "@/lib/reveal";
import { requireFeature, hasFeatureAccess } from "@/lib/permissions";
import { FEATURE_KEYS, FEATURE_LABEL } from "@/lib/constants";

export default async function SaisiePage({ searchParams }: { searchParams: { month?: string } }) {
  const { allowed, user } = await requireFeature(FEATURE_KEYS.SAISIE);
  if (!allowed) return <AccessDenied feature={FEATURE_LABEL[FEATURE_KEYS.SAISIE]} />;

  // Verrou financier : on sort AVANT de calculer quoi que ce soit. Les
  // montants ne doivent pas exister dans la réponse, pas seulement être
  // masqués à l'affichage.
  if (!(await canRevealAmounts())) return <RevealGate what="Les salaires et la production" />;

  const prisma = await tenantDb();

  // Désactiver ou supprimer un collaborateur est un droit distinct de la
  // saisie : réservé par défaut au Manager, réglable dans Paramètres.
  const canManageCollaborators = await hasFeatureAccess(user.roleId, FEATURE_KEYS.COLLABORATEURS_GESTION);

  const month = searchParams.month || currentMonth();

  const [collaborators, contracts, charges, indirectEntries, clients] = await Promise.all([
    getAllCollaborators(),
    getMonthlyContracts(month),
    prisma.charge.findMany({ where: { month }, orderBy: { createdAt: "asc" } }),
    prisma.indirectEntry.findMany({ where: { month } }),
    prisma.client.findMany({ orderBy: { name: "asc" }, select: { name: true, plafondAnnuel: true } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Saisie du mois"
        description={`Production, charges directes et charges de structure de ${formatMonthLabel(month).toLowerCase()}.`}
      />
      <SaisieTabs
        month={month}
        collaborators={collaborators}
        contracts={JSON.parse(JSON.stringify(contracts))}
        charges={charges}
        indirectEntries={indirectEntries}
        clients={clients}
        canManageCollaborators={canManageCollaborators}
      />
    </div>
  );
}
