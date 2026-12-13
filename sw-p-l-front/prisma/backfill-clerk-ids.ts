/**
 * Remplit User.clerkUserId pour les lignes créées avant le passage à Clerk.
 *
 * L'appariement se fait par email — c'est la seule donnée commune aux deux
 * systèmes à ce stade. C'est précisément parce que l'email est un mauvais
 * identifiant durable (il est modifiable dans Clerk) qu'on le remplace ici par
 * l'id Clerk, stable et immuable.
 *
 * À lancer une fois, après la migration add_clerk_user_id :
 *   npx tsx prisma/backfill-clerk-ids.ts
 *
 * Le script est idempotent : le relancer ne fait que réécrire les mêmes valeurs.
 */
import { createClerkClient } from "@clerk/backend";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) throw new Error("CLERK_SECRET_KEY manquant dans .env");

  const clerk = createClerkClient({ secretKey });
  const { data: clerkUsers } = await clerk.users.getUserList({ limit: 500 });

  let matched = 0;

  for (const clerkUser of clerkUsers) {
    const email = clerkUser.primaryEmailAddress?.emailAddress?.toLowerCase();
    if (!email) continue;

    // updateMany plutôt que update : ne lève pas si aucune ligne ne correspond,
    // ce qui arrive pour un compte Clerk sans utilisateur applicatif.
    const { count } = await prisma.user.updateMany({
      where: { email },
      data: { clerkUserId: clerkUser.id },
    });

    if (count > 0) {
      matched += count;
      console.log(`  ${email} -> ${clerkUser.id}`);
    } else {
      console.warn(`  ${email} : aucun User en base, ignoré`);
    }
  }

  const orphans = await prisma.user.findMany({
    where: { clerkUserId: null },
    select: { email: true },
  });

  console.log(`\n${matched} ligne(s) rattachée(s) sur ${clerkUsers.length} compte(s) Clerk.`);

  if (orphans.length > 0) {
    // Bloquant : ces comptes ne pourront plus se connecter une fois que
    // requireSession() cherchera par clerkUserId.
    console.error(
      `\n${orphans.length} utilisateur(s) sans clerkUserId — ils seront rejetés à la connexion :`
    );
    for (const o of orphans) console.error(`  - ${o.email}`);
    process.exitCode = 1;
  } else {
    console.log("Tous les utilisateurs ont un clerkUserId.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
