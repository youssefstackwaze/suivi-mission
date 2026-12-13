/**
 * Accorde la nouvelle fonctionnalité « Collaborateurs — désactiver / supprimer »
 * au rôle Manager de chaque société existante.
 *
 * Nécessaire parce que la matrice de permissions est une liste blanche : une
 * clé qui vient d'être ajoutée n'est accordée à personne tant qu'aucune ligne
 * ne l'autorise. Sans ce script, plus personne — pas même le Manager — ne
 * pourrait désactiver un collaborateur.
 *
 *   npx tsx prisma/grant-collab-management.ts
 */
import { PrismaClient as TenantClient } from "@prisma/client";
import { PrismaClient as PlatformClient } from ".prisma/platform";

const FEATURE = "collaborateurs_gestion";
const ROLE = "Manager";

const platform = new PlatformClient();

function tenantClientFor(schemaName: string) {
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.set("schema", schemaName);
  url.searchParams.set("options", `-c search_path=${schemaName}`);
  return new TenantClient({ datasourceUrl: url.toString() });
}

async function main() {
  const companies = await platform.company.findMany({ orderBy: { createdAt: "asc" } });

  for (const company of companies) {
    const db = tenantClientFor(company.schemaName);
    try {
      const role = await db.role.findUnique({ where: { name: ROLE } });

      if (!role) {
        console.warn(`${company.name} : aucun rôle « ${ROLE} » — à accorder à la main depuis Paramètres`);
        continue;
      }

      await db.featurePermission.upsert({
        where: { roleId_featureKey: { roleId: role.id, featureKey: FEATURE } },
        update: { canAccess: true },
        create: { roleId: role.id, featureKey: FEATURE, canAccess: true },
      });

      console.log(`${company.name} : accordé à « ${ROLE} »`);
    } finally {
      await db.$disconnect();
    }
  }

  console.log(`\n${companies.length} société(s) traitée(s). Les autres rôles restent refusés par défaut.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => platform.$disconnect());
