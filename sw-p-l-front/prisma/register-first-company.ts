/**
 * Rattache les données existantes à une première société.
 *
 * Le schéma `public` n'est pas déplacé : il devient simplement le schéma de
 * cette société. Aucune donnée ne bouge.
 *
 *   npx tsx prisma/register-first-company.ts
 */
import { PrismaClient as TenantClient } from "@prisma/client";
import { PrismaClient as PlatformClient } from ".prisma/platform";

const tenant = new TenantClient();
const platform = new PlatformClient();

const NAME = process.env.FIRST_COMPANY_NAME ?? "Cabinet";
const SLUG = process.env.FIRST_COMPANY_SLUG ?? "cabinet";

async function main() {
  const company = await platform.company.upsert({
    where: { schemaName: "public" },
    update: {},
    create: { name: NAME, slug: SLUG, schemaName: "public" },
  });
  console.log(`Société : ${company.name} -> /${company.slug} (schéma ${company.schemaName})`);

  const users = await tenant.user.findMany({ select: { email: true, clerkUserId: true } });
  let linked = 0;

  for (const u of users) {
    if (!u.clerkUserId) {
      console.warn(`  ${u.email} : pas de clerkUserId, ignoré`);
      continue;
    }
    await platform.membership.upsert({
      where: { clerkUserId: u.clerkUserId },
      update: { companyId: company.id },
      create: { clerkUserId: u.clerkUserId, companyId: company.id },
    });
    console.log(`  ${u.email} rattaché`);
    linked++;
  }

  console.log(`\n${linked}/${users.length} utilisateur(s) rattaché(s).`);
  console.log(`\nAjoute ceci à .env pour accéder à /admin :`);
  console.log(`PLATFORM_ADMIN_CLERK_IDS="${users.map((u) => u.clerkUserId).filter(Boolean).join(",")}"`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await tenant.$disconnect(); await platform.$disconnect(); });
