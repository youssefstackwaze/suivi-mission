import { mondayOf, currentMonth } from "@/lib/format";
import { tenantDb } from "@/lib/tenant";
import { requireFeature } from "@/lib/permissions";
import { FEATURE_KEYS, FEATURE_LABEL, TEAM_METRICS } from "@/lib/constants";
import AccessDenied from "@/components/AccessDenied";
import { PageHeader } from "@/components/ui";
import WeeklyMetricsTable from "@/components/equipe/WeeklyMetricsTable";
import AccountsPanel from "@/components/equipe/AccountsPanel";

export default async function EquipeCommercialPage() {
  const { user, allowed } = await requireFeature(FEATURE_KEYS.EQUIPE_COMMERCIAL);
  if (!allowed) return <AccessDenied feature={FEATURE_LABEL[FEATURE_KEYS.EQUIPE_COMMERCIAL]} />;

  const prisma = await tenantDb();

  const weekStart = mondayOf();
  const month = currentMonth();

  const [users, metrics, accounts, reviews] = await Promise.all([
    prisma.user.findMany({ orderBy: { name: "asc" } }),
    prisma.teamActivityMetric.findMany({ where: { teamType: "COMMERCIAL", weekStart } }),
    prisma.account.findMany({ include: { owner: true }, orderBy: { name: "asc" } }),
    prisma.accountMonthlyReview.findMany({ where: { month } }),
  ]);

  const members = users.map((u) => ({
    userId: u.id,
    name: u.name,
    isMe: u.id === user.id,
    values: Object.fromEntries(
      TEAM_METRICS.COMMERCIAL.map((m) => [m.key, metrics.find((x) => x.userId === u.id && x.metricKey === m.key)?.value ?? 0])
    ),
  }));

  const accountRows = accounts.map((a) => {
    const review = reviews.find((r) => r.accountId === a.id);
    return { id: a.id, name: a.name, ownerName: a.owner.name, review: review ? { caGenerated: review.caGenerated, newContractSigned: review.newContractSigned, note: review.note } : undefined };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Équipe — Commercial"
        description="Activité hebdomadaire et rétrospective des comptes clients."
      />
      <WeeklyMetricsTable teamType="COMMERCIAL" weekStart={weekStart} members={members} />
      <AccountsPanel month={month} accounts={accountRows} />
    </div>
  );
}
