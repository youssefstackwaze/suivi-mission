import { mondayOf } from "@/lib/format";
import { tenantDb } from "@/lib/tenant";
import { requireFeature } from "@/lib/permissions";
import { FEATURE_KEYS, FEATURE_LABEL, TEAM_METRICS } from "@/lib/constants";
import AccessDenied from "@/components/AccessDenied";
import { PageHeader } from "@/components/ui";
import WeeklyMetricsTable from "@/components/equipe/WeeklyMetricsTable";

export default async function EquipeRhPage() {
  const { user, allowed } = await requireFeature(FEATURE_KEYS.EQUIPE_RH);
  if (!allowed) return <AccessDenied feature={FEATURE_LABEL[FEATURE_KEYS.EQUIPE_RH]} />;

  const prisma = await tenantDb();

  const weekStart = mondayOf();
  const [users, metrics] = await Promise.all([
    prisma.user.findMany({ orderBy: { name: "asc" } }),
    prisma.teamActivityMetric.findMany({ where: { teamType: "RH", weekStart } }),
  ]);

  const members = users.map((u) => ({
    userId: u.id,
    name: u.name,
    isMe: u.id === user.id,
    values: Object.fromEntries(
      TEAM_METRICS.RH.map((m) => [m.key, metrics.find((x) => x.userId === u.id && x.metricKey === m.key)?.value ?? 0])
    ),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Équipe — RH & Talent acquisition"
        description="Suivi de l'activité hebdomadaire de l'équipe."
      />
      <WeeklyMetricsTable teamType="RH" weekStart={weekStart} members={members} />
    </div>
  );
}
