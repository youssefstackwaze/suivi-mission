-- Identifiant du compte Clerk sur User : clé de jointure entre la session
-- authentifiée et la ligne applicative, à la place de l'email (modifiable
-- dans Clerk, donc peu fiable comme identifiant).
--
-- La colonne est nullable : les lignes créées avant le passage à Clerk n'ont
-- pas de valeur. Le remplissage se fait ensuite via prisma/backfill-clerk-ids.ts.

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "clerkUserId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_clerkUserId_key" ON "User"("clerkUserId");
