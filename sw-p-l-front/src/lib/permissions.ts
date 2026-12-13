import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import { tenantDb } from "./tenant";
import { FEATURE_LABEL, ALL_FEATURES, type FeatureKey } from "./constants";
import { isPlatformAdmin } from "./platform-admin";

// Rôle fictif du super-administrateur dans une société dont il n'est pas
// membre. Ne correspond à aucune ligne Role : il est court-circuité partout où
// les droits sont évalués.
const PLATFORM_ADMIN_ROLE_ID = "__platform_admin__";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  roleId: string;
  roleName: string;
  collaboratorId: string | null;
};

// À appeler en tout premier dans chaque page/layout protégé : redirige vers
// /login si personne n'est connecté.
//
// L'identité vient du token de session Clerk, déjà vérifié par le middleware :
// auth() n'en extrait que le userId, sans appel réseau vers Clerk — contrairement
// à currentUser(). Ce userId est la clé de jointure vers la ligne User ; les
// rôles et les permissions, eux, restent en base.
//
// cache() mémoïse le résultat pour la durée d'une requête : le layout, la page
// et chaque server action appellent tous requireSession(), ce qui ferait sinon
// autant de requêtes Postgres identiques.
export const requireSession = cache(async (): Promise<SessionUser> => {
  const prisma = await tenantDb();
  const { userId } = await auth();
  if (!userId) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { clerkUserId: userId },
    include: { role: true },
  });

  // Le super-administrateur visite les sociétés dont il n'est pas membre : il
  // n'a de ligne User que dans la sienne. Ce n'est pas une anomalie, on lui
  // fabrique une session synthétique.
  //
  // id vide et volontairement inutilisable : les deux actions qui écrivent une
  // ligne rattachée à l'utilisateur (métriques hebdo, création de compte
  // client) échoueront sur la clé étrangère plutôt que d'attribuer des données
  // à un utilisateur qui n'existe pas dans cette société.
  if (!user && (await isPlatformAdmin())) {
    return {
      id: "",
      name: "Super-admin",
      email: "",
      roleId: PLATFORM_ADMIN_ROLE_ID,
      roleName: "Super-admin",
      collaboratorId: null,
    };
  }

  // Compte Clerk valide mais sans ligne User correspondante. On ne peut pas
  // renvoyer vers /login : la session Clerk est active, la page de connexion
  // renverrait aussitôt ici et on bouclerait. On échoue franchement.
  if (!user) {
    throw new Error(
      `Le compte Clerk ${userId} est authentifié mais n'a pas de ligne User en base. ` +
        `Crée-le depuis Paramètres → Utilisateurs, ou lance "npx tsx prisma/backfill-clerk-ids.ts".`
    );
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roleId: user.roleId,
    roleName: user.role.name,
    collaboratorId: user.collaboratorId,
  };
});

// Vérifie si le rôle donné a accès à la fonctionnalité. Par défaut : refusé
// (liste blanche), sauf si une ligne FeaturePermission l'autorise explicitement.
//
// Mémoïsé par requête, comme requireSession : une page gardée qui vérifie aussi
// son droit dans une action ne paie qu'une seule requête. Bien cache() de React
// et jamais unstable_cache — ce résultat dépend de la session courante et ne
// doit surtout pas être partagé entre deux requêtes.
export const hasFeatureAccess = cache(async (roleId: string, feature: FeatureKey): Promise<boolean> => {
  // Le super-admin n'emprunte pas un rôle de la société visitée : ses droits ne
  // doivent pas dépendre de la façon dont CETTE société a configuré sa matrice.
  if (roleId === PLATFORM_ADMIN_ROLE_ID) return await isPlatformAdmin();

  const prisma = await tenantDb();
  const perm = await prisma.featurePermission.findUnique({
    where: { roleId_featureKey: { roleId, featureKey: feature } },
  });
  return !!perm?.canAccess;
});

// Combine les deux : usage typique en haut d'une page server component.
//
// Ne bloque rien de lui-même — l'appelant doit tester `allowed`. C'est voulu
// pour les pages, qui veulent rendre <AccessDenied /> à l'intérieur de la
// coquille de l'application plutôt que de lever une erreur. Pour tout le reste,
// utiliser assertFeature() ci-dessous, qui échoue au lieu de laisser passer.
export async function requireFeature(feature: FeatureKey): Promise<{ user: SessionUser; allowed: boolean }> {
  const user = await requireSession();
  const allowed = await hasFeatureAccess(user.roleId, feature);
  return { user, allowed };
}

// Variante stricte, à utiliser dans les server actions.
//
// Chaque export d'un fichier "use server" est un endpoint POST appelable
// directement par son identifiant d'action, sans passer par l'interface : une
// mutation non gardée est donc ouverte à tout compte authentifié, quel que soit
// son rôle. Contrairement à requireFeature(), un refus ici lève — impossible de
// l'ignorer par oubli.
//
// Renvoie l'utilisateur, ce qui évite un second requireSession() dans les
// actions qui ont besoin de user.id.
export async function assertFeature(feature: FeatureKey): Promise<SessionUser> {
  const user = await requireSession();
  const allowed = await hasFeatureAccess(user.roleId, feature);

  if (!allowed) {
    throw new Error(`Accès refusé : ${FEATURE_LABEL[feature] ?? feature}`);
  }

  return user;
}

export async function getAllowedFeatures(roleId: string): Promise<Set<string>> {
  // Sans ça, le Sidebar du super-admin serait vide dans les sociétés dont il
  // n'est pas membre : aucune ligne FeaturePermission ne porte ce rôle.
  if (roleId === PLATFORM_ADMIN_ROLE_ID && (await isPlatformAdmin())) {
    return new Set<string>(ALL_FEATURES);
  }

  const prisma = await tenantDb();
  const perms = await prisma.featurePermission.findMany({ where: { roleId, canAccess: true } });
  return new Set(perms.map((p) => p.featureKey));
}
