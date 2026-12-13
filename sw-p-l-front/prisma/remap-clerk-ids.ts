/**
 * Réassocie les comptes applicatifs à une NOUVELLE instance Clerk.
 *
 * À lancer après avoir basculé CLERK_SECRET_KEY vers l'instance de production,
 * et après y avoir recréé les comptes avec les mêmes emails.
 *
 * Pourquoi ce script existe en plus de backfill-clerk-ids.ts : une instance
 * Clerk émet ses propres identifiants `user_…`. Or cet identifiant vit à DEUX
 * endroits — `User.clerkUserId` dans chaque schéma de société, et
 * `Membership.clerkUserId` dans le schéma `platform`. L'ancien script ne
 * traitait que le premier, et seulement dans le schéma par défaut. Après une
 * bascule d'instance, les rattachements pointeraient sur des identifiants
 * morts et plus personne n'accéderait à sa société.
 *
 * Par défaut le script n'écrit RIEN : il affiche ce qu'il ferait.
 *
 *   npx tsx prisma/remap-clerk-ids.ts            # simulation
 *   npx tsx prisma/remap-clerk-ids.ts --apply    # écriture
 *
 * Avant --apply, faire une copie de secours :
 *   CREATE TABLE platform."Membership_backup" AS SELECT * FROM platform."Membership";
 */
import { createClerkClient } from "@clerk/backend";
import { PrismaClient as TenantClient } from "@prisma/client";
import { PrismaClient as PlatformClient } from ".prisma/platform";

const APPLY = process.argv.includes("--apply");

const platform = new PlatformClient();

// Un client par schéma, comme en production : le paramètre `options` est ce qui
// fixe réellement le search_path — `schema=` seul ne s'applique pas à
// l'exécution.
function tenantClientFor(schemaName: string): TenantClient {
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.set("schema", schemaName);
  url.searchParams.set("options", `-c search_path=${schemaName}`);
  return new TenantClient({ datasourceUrl: url.toString() });
}

// Annuaire de la nouvelle instance, indexé par email. On retient toutes les
// adresses vérifiées du compte, pas seulement la principale : un utilisateur
// recréé peut avoir sa principale différente de celle d'origine.
async function clerkIdsByEmail(): Promise<Map<string, string>> {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) throw new Error("CLERK_SECRET_KEY manquant");

  const clerk = createClerkClient({ secretKey });
  const byEmail = new Map<string, string>();

  for (let offset = 0; ; offset += 100) {
    const { data } = await clerk.users.getUserList({ limit: 100, offset });
    if (data.length === 0) break;

    for (const user of data) {
      for (const address of user.emailAddresses) {
        byEmail.set(address.emailAddress.toLowerCase(), user.id);
      }
    }

    if (data.length < 100) break;
  }

  return byEmail;
}

type Change = {
  company: string;
  schemaName: string;
  email: string;
  oldId: string | null;
  newId: string;
};

async function main() {
  console.log(APPLY ? "MODE ÉCRITURE\n" : "SIMULATION — rien ne sera écrit. Ajoute --apply pour appliquer.\n");

  const byEmail = await clerkIdsByEmail();
  console.log(`${byEmail.size} adresse(s) trouvée(s) dans l'instance Clerk courante.\n`);

  const companies = await platform.company.findMany({ orderBy: { createdAt: "asc" } });
  const changes: Change[] = [];
  const unmatched: { company: string; email: string }[] = [];

  for (const company of companies) {
    console.log(`${company.name}  (schéma ${company.schemaName})`);
    const db = tenantClientFor(company.schemaName);

    try {
      const users = await db.user.findMany({ select: { id: true, email: true, clerkUserId: true } });

      for (const user of users) {
        const newId = byEmail.get(user.email.toLowerCase());

        if (!newId) {
          // On ne touche à rien : écraser par null couperait l'accès sans
          // possibilité de revenir en arrière.
          console.log(`  ${user.email.padEnd(24)} AUCUN compte Clerk — ignoré`);
          unmatched.push({ company: company.name, email: user.email });
          continue;
        }

        if (user.clerkUserId === newId) {
          console.log(`  ${user.email.padEnd(24)} déjà à jour`);
          continue;
        }

        console.log(`  ${user.email.padEnd(24)} ${user.clerkUserId ?? "(vide)"} -> ${newId}`);
        changes.push({
          company: company.name,
          schemaName: company.schemaName,
          email: user.email,
          oldId: user.clerkUserId,
          newId,
        });

        if (APPLY) {
          await db.user.update({ where: { id: user.id }, data: { clerkUserId: newId } });

          // Le rattachement porte l'ancien identifiant : il faut le retirer
          // avant de poser le nouveau, `clerkUserId` étant unique.
          if (user.clerkUserId) {
            await platform.membership.deleteMany({ where: { clerkUserId: user.clerkUserId } });
          }
          await platform.membership.upsert({
            where: { clerkUserId: newId },
            update: { companyId: company.id },
            create: { clerkUserId: newId, companyId: company.id },
          });
        }
      }
    } finally {
      await db.$disconnect();
    }

    console.log();
  }

  console.log(`${changes.length} réassociation(s) ${APPLY ? "appliquée(s)" : "à appliquer"}.`);

  if (unmatched.length > 0) {
    console.error(`\n${unmatched.length} utilisateur(s) sans compte dans la nouvelle instance :`);
    for (const u of unmatched) console.error(`  - ${u.email}  (${u.company})`);
    console.error("\nCrée-les dans Clerk avec le MÊME email, puis relance.");
    process.exitCode = 1;
  }

  // PLATFORM_ADMIN_CLERK_IDS contient des identifiants de l'ancienne instance :
  // sans mise à jour, le super-admin perd l'accès à Paramètres → Sociétés,
  // c'est-à-dire au seul écran permettant de réparer.
  const admins = (process.env.PLATFORM_ADMIN_CLERK_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const stale = admins.filter((id) => ![...byEmail.values()].includes(id));

  if (stale.length > 0) {
    console.error(`\nPLATFORM_ADMIN_CLERK_IDS contient ${stale.length} identifiant(s) inconnu(s) de cette instance :`);
    for (const id of stale) console.error(`  - ${id}`);
    console.error("\nRemplace-les par les nouveaux identifiants, sinon plus personne n'est super-admin.");
    process.exitCode = 1;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => platform.$disconnect());
