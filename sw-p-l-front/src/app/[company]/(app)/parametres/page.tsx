import { tenantDb } from "@/lib/tenant";
import { requireFeature } from "@/lib/permissions";
import { FEATURE_KEYS, FEATURE_LABEL } from "@/lib/constants";
import AccessDenied from "@/components/AccessDenied";
import { PageHeader } from "@/components/ui";
import PermissionsMatrix from "@/components/parametres/PermissionsMatrix";
import UsersPanel from "@/components/parametres/UsersPanel";
import ClientsPanel from "@/components/parametres/ClientsPanel";
import CompaniesPanel from "@/components/admin/CompaniesPanel";
import { isPlatformAdmin } from "@/lib/platform-admin";
import { platformDb } from "@/lib/platform";

export default async function ParametresPage() {
  const { allowed } = await requireFeature(FEATURE_KEYS.PARAMETRES);
  if (!allowed) return <AccessDenied feature={FEATURE_LABEL[FEATURE_KEYS.PARAMETRES]} />;

  const prisma = await tenantDb();

  // Le panneau Sociétés dépasse le périmètre d'une société : il n'apparaît
  // que pour le super-administrateur, et le contrôle est refait côté action.
  const superAdmin = await isPlatformAdmin();
  const companies = superAdmin
    ? await platformDb.company.findMany({
        orderBy: { createdAt: "asc" },
        include: { _count: { select: { memberships: true } } },
      })
    : [];

  const [roles, permissions, users, collaborators, clients] = await Promise.all([
    prisma.role.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.featurePermission.findMany(),
    prisma.user.findMany({ include: { role: true }, orderBy: { name: "asc" } }),
    prisma.collaborator.findMany({ orderBy: { name: "asc" } }),
    prisma.client.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Paramètres"
        description="Rôles, accès aux fonctionnalités, comptes utilisateurs et clients."
      />
      <PermissionsMatrix roles={roles} permissions={permissions} />
      <UsersPanel users={JSON.parse(JSON.stringify(users))} roles={roles} collaborators={collaborators} />
      <ClientsPanel clients={clients.map((c) => ({ id: c.id, name: c.name, plafondAnnuel: c.plafondAnnuel }))} />

      {superAdmin && (
        <CompaniesPanel
          companies={companies.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            schemaName: c.schemaName,
            members: c._count.memberships,
          }))}
        />
      )}
    </div>
  );
}
