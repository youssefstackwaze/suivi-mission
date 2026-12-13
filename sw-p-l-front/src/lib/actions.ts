"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { clerkClient } from "@clerk/nextjs/server";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { tenantDb, getTenant } from "./tenant";
import { assertFeature } from "./permissions";
import { FEATURE_KEYS, type FeatureKey } from "./constants";

function num(v: FormDataEntryValue | null): number {
  if (v === null) return 0;
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}
// revalidatePath attend le chemin réel, qui vit désormais sous /{societe}.
// Sans le préfixe, l'invalidation viserait une route qui n'existe plus.
async function revalidateTenant(...paths: string[]) {
  const { slug } = await getTenant();
  for (const path of paths) {
    revalidatePath(path === "/" ? `/${slug}` : `/${slug}${path}`);
  }
}

function str(v: FormDataEntryValue | null): string {
  return v ? String(v) : "";
}

// ---------------------------------------------------------------------------
// Collaborateurs
// ---------------------------------------------------------------------------
export async function createCollaborator(formData: FormData) {
  await assertFeature(FEATURE_KEYS.SAISIE);
  const prisma = await tenantDb();
  const name = str(formData.get("name"));
  if (!name) throw new Error("Nom requis");
  await prisma.collaborator.create({ data: { name } });
  await revalidateTenant("/ressources");
  await revalidateTenant("/saisie");
}

export async function renameCollaborator(id: string, name: string) {
  await assertFeature(FEATURE_KEYS.SAISIE);
  const prisma = await tenantDb();
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Nom requis");
  await prisma.collaborator.update({ where: { id }, data: { name: trimmed } });
  await revalidateTenant("/ressources");
  await revalidateTenant("/saisie");
  await revalidateTenant("/");
}

// Désactiver plutôt que supprimer, pour qui a quitté le cabinet : le
// collaborateur disparaît des écrans mais son historique reste, donc les P&L
// des mois passés ne bougent pas.
export async function setCollaboratorActive(id: string, active: boolean) {
  await assertFeature(FEATURE_KEYS.COLLABORATEURS_GESTION);
  const prisma = await tenantDb();
  await prisma.collaborator.update({ where: { id }, data: { active } });
  await revalidateTenant("/ressources");
  await revalidateTenant("/saisie");
  await revalidateTenant("/");
}

// Suppression réelle, réservée aux lignes créées par erreur.
export async function deleteCollaborator(id: string) {
  await assertFeature(FEATURE_KEYS.COLLABORATEURS_GESTION);
  const prisma = await tenantDb();

  // Le refus est le cœur de cette action. MonthlyContract et CollaboratorEvent
  // sont en cascade depuis Collaborator, et MissionLine depuis MonthlyContract :
  // supprimer quelqu'un qui a produit réécrirait silencieusement le CA de mois
  // déjà clôturés.
  const contracts = await prisma.monthlyContract.count({ where: { collaboratorId: id } });
  if (contracts > 0) {
    throw new Error(
      `Suppression impossible : ${contracts} mois de production existent pour ce collaborateur. ` +
        `Désactive-le plutôt — son historique restera dans les P&L passés.`
    );
  }

  await prisma.collaborator.delete({ where: { id } });
  await revalidateTenant("/ressources");
  await revalidateTenant("/saisie");
  await revalidateTenant("/");
}

// ---------------------------------------------------------------------------
// Production : sauvegarde en bloc de tous les contrats + missions d'un
// collaborateur pour un mois donné (payload JSON, pas FormData, car imbriqué).
// Stratégie simple et sûre : on supprime tout ce qui existait pour ce
// (collaborateur, mois) puis on recrée — cascade sur les missions.
// ---------------------------------------------------------------------------
export interface ContractPayload {
  type: "CDI" | "PORTAGE" | "STT";
  salaireNet: number;
  chargeSociale: number;
  coutTotal?: number;
  provisionConges: number;
  provisionRtt: number;
  cjm:number
  missions: { client: string; tjm: number; jours: number; plafondAnnuel?: number | null }[];
}

export async function saveCollaboratorMonth(collaboratorId: string, month: string, contracts: ContractPayload[]) {
  await assertFeature(FEATURE_KEYS.SAISIE);
  const prisma = await tenantDb();

  await prisma.$transaction(async (tx) => {
    await tx.monthlyContract.deleteMany({ where: { collaboratorId, month } });
    for (const c of contracts) {
      await tx.monthlyContract.create({
        data: {
          collaboratorId,
          month,
          type: c.type,
          salaireNet: c.salaireNet,
          chargeSociale: c.chargeSociale,
          coutTotal: c.coutTotal ?? c.salaireNet + c.chargeSociale,
          provisionConges: c.provisionConges,
          provisionRtt: c.provisionRtt,
          cjm:c.cjm
          ,
          missions: {
            create: c.missions
              .filter((m) => m.client.trim() !== "")
              .map((m) => ({ client: m.client, tjm: m.tjm, jours: m.jours, plafondAnnuel: m.plafondAnnuel ?? null })),
          },
        },
      });
    }
  });
  await revalidateTenant("/saisie");
  await revalidateTenant("/ressources");
  await revalidateTenant("/pnl");
  await revalidateTenant("/");
}

// ---------------------------------------------------------------------------
// Charges directes
// ---------------------------------------------------------------------------
export async function createCharge(formData: FormData) {
  await assertFeature(FEATURE_KEYS.SAISIE);
  const prisma = await tenantDb();
  const month = str(formData.get("month"));
  const category = str(formData.get("category")) as any;
  const label = str(formData.get("label")) || "Sans libellé";
  const amount = num(formData.get("amount"));
  const note = str(formData.get("note")) || null;
  await prisma.charge.create({ data: { month, category, label, amount, note } });
  await revalidateTenant("/saisie");
  await revalidateTenant("/pnl");
  await revalidateTenant("/");
}
export async function deleteCharge(id: string) {
  await assertFeature(FEATURE_KEYS.SAISIE);
  const prisma = await tenantDb();
  await prisma.charge.delete({ where: { id } });
  await revalidateTenant("/saisie");
  await revalidateTenant("/pnl");
  await revalidateTenant("/");
}

// ---------------------------------------------------------------------------
// Charges indirectes (structure)
// ---------------------------------------------------------------------------
export async function upsertIndirectEntry(formData: FormData) {
  await assertFeature(FEATURE_KEYS.SAISIE);
  const prisma = await tenantDb();
  const month = str(formData.get("month"));
  const lineCode = str(formData.get("lineCode")) as any;
  const amount = num(formData.get("amount"));
  const note = str(formData.get("note")) || null;
  await prisma.indirectEntry.upsert({
    where: { month_lineCode: { month, lineCode } },
    create: { month, lineCode, amount, note },
    update: { amount, note },
  });
  await revalidateTenant("/saisie");
  await revalidateTenant("/pnl");
  await revalidateTenant("/");
}

// ---------------------------------------------------------------------------
// Corrections manuelles du P&L
// ---------------------------------------------------------------------------
export async function setPnlOverride(month: string, lineKey: string, value: number) {
  await assertFeature(FEATURE_KEYS.PNL);
  const prisma = await tenantDb();
  await prisma.pnlOverride.upsert({
    where: { month_lineKey: { month, lineKey } },
    create: { month, lineKey, value },
    update: { value },
  });
  await revalidateTenant("/pnl");
  await revalidateTenant("/");
}
export async function clearPnlOverride(month: string, lineKey: string) {
  await assertFeature(FEATURE_KEYS.PNL);
  const prisma = await tenantDb();
  await prisma.pnlOverride.deleteMany({ where: { month, lineKey } });
  await revalidateTenant("/pnl");
  await revalidateTenant("/");
}

// ---------------------------------------------------------------------------
// Dossier RH & suivi de mission (même table, catégorie différente)
// ---------------------------------------------------------------------------
export async function createCollaboratorEvent(formData: FormData) {
  await assertFeature(FEATURE_KEYS.RESSOURCES);
  const prisma = await tenantDb();
  const collaboratorId = str(formData.get("collaboratorId"));
  const category = str(formData.get("category")) as "RH" | "SUIVI_MISSION";
  const type = str(formData.get("type")) || "AUTRE";
  const date = new Date(str(formData.get("date")) || new Date().toISOString());
  const note = str(formData.get("note"));
  const documentUrl = str(formData.get("documentUrl")) || null;
  await prisma.collaboratorEvent.create({ data: { collaboratorId, category, type, date, note, documentUrl } });
  await revalidateTenant(`/ressources/${collaboratorId}`);
}
export async function deleteCollaboratorEvent(id: string, collaboratorId: string) {
  await assertFeature(FEATURE_KEYS.RESSOURCES);
  const prisma = await tenantDb();
  await prisma.collaboratorEvent.delete({ where: { id } });
  await revalidateTenant(`/ressources/${collaboratorId}`);
}

// ---------------------------------------------------------------------------
// Équipe — Objectifs : chacun ne peut écrire QUE ses propres métriques.
// ---------------------------------------------------------------------------
export async function saveWeeklyMetric(teamType: "COMMERCIAL" | "RH", weekStart: string, metricKey: string, value: number) {
  // Le type TypeScript ne vaut rien ici : l'argument arrive par RPC et peut
  // être n'importe quoi. Sans ce filtre, une valeur inconnue tomberait dans la
  // branche RH du ternaire ci-dessous.
  if (teamType !== "COMMERCIAL" && teamType !== "RH") {
    throw new Error(`Équipe inconnue : ${teamType}`);
  }

  // On dérive la fonctionnalité à contrôler de teamType au lieu de lui faire
  // confiance : sans ça, un utilisateur n'ayant que equipe_rh écrirait des
  // métriques COMMERCIAL.
  const user = await assertFeature(
    teamType === "COMMERCIAL" ? FEATURE_KEYS.EQUIPE_COMMERCIAL : FEATURE_KEYS.EQUIPE_RH
  );
  const prisma = await tenantDb();
  await prisma.teamActivityMetric.upsert({
    where: { userId_weekStart_metricKey: { userId: user.id, weekStart, metricKey } },
    create: { userId: user.id, teamType, weekStart, metricKey, value },
    update: { value },
  });
  await revalidateTenant("/equipe/commercial");
  await revalidateTenant("/equipe/rh");
}

export async function createAccount(formData: FormData) {
  const user = await assertFeature(FEATURE_KEYS.EQUIPE_COMMERCIAL);
  const prisma = await tenantDb();
  const name = str(formData.get("name"));
  await prisma.account.create({ data: { name, ownerId: user.id } });
  await revalidateTenant("/equipe/commercial");
}
export async function upsertAccountReview(formData: FormData) {
  await assertFeature(FEATURE_KEYS.EQUIPE_COMMERCIAL);
  const prisma = await tenantDb();
  const accountId = str(formData.get("accountId"));
  const month = str(formData.get("month"));
  const caGenerated = num(formData.get("caGenerated"));
  const newContractSigned = str(formData.get("newContractSigned")) === "on";
  const note = str(formData.get("note")) || null;
  await prisma.accountMonthlyReview.upsert({
    where: { accountId_month: { accountId, month } },
    create: { accountId, month, caGenerated, newContractSigned, note },
    update: { caGenerated, newContractSigned, note },
  });
  await revalidateTenant("/equipe/commercial");
}

// ---------------------------------------------------------------------------
// Référentiel clients (Paramètres)
// ---------------------------------------------------------------------------
export async function createClient(formData: FormData) {
  await assertFeature(FEATURE_KEYS.PARAMETRES);
  const prisma = await tenantDb();

  const name = str(formData.get("name")).trim();
  if (!name) throw new Error("Nom du client requis");

  // Plafond vide = pas de plafond, et non zéro : un plafond à 0 bloquerait
  // toute facturation dans le suivi.
  const raw = str(formData.get("plafondAnnuel")).trim();
  const plafondAnnuel = raw === "" ? null : num(formData.get("plafondAnnuel"));

  const existing = await prisma.client.findUnique({ where: { name } });
  if (existing) throw new Error(`Le client « ${name} » existe déjà.`);

  await prisma.client.create({ data: { name, plafondAnnuel } });
  await revalidateTenant("/parametres");
  await revalidateTenant("/ressources");
}

export async function updateClientPlafond(id: string, plafondAnnuel: number | null) {
  await assertFeature(FEATURE_KEYS.PARAMETRES);
  const prisma = await tenantDb();
  await prisma.client.update({ where: { id }, data: { plafondAnnuel } });
  await revalidateTenant("/parametres");
  await revalidateTenant("/ressources");
}

export async function deleteClient(id: string) {
  await assertFeature(FEATURE_KEYS.PARAMETRES);
  const prisma = await tenantDb();
  // Les MissionLine référencent le client par son nom, pas par clé étrangère :
  // supprimer la fiche ne détruit aucune mission, elle perd seulement son
  // plafond par défaut.
  await prisma.client.delete({ where: { id } });
  await revalidateTenant("/parametres");
  await revalidateTenant("/ressources");
}

// ---------------------------------------------------------------------------
// Rôles & permissions (Paramètres)
// ---------------------------------------------------------------------------
export async function createRole(formData: FormData) {
  await assertFeature(FEATURE_KEYS.PARAMETRES);
  const prisma = await tenantDb();
  const name = str(formData.get("name"));
  if (!name) throw new Error("Nom de rôle requis");
  await prisma.role.create({ data: { name } });
  await revalidateTenant("/parametres");
}
export async function toggleFeaturePermission(roleId: string, featureKey: string, canAccess: boolean) {
  // Les trois arguments viennent du client. Sans cette garde, n'importe quel
  // compte connecté s'octroie le droit de son choix sur son propre rôle, ce qui
  // annule tout le modèle de permissions.
  const user = await assertFeature(FEATURE_KEYS.PARAMETRES);
  const prisma = await tenantDb();

  // featureKey est une chaîne libre en base : une valeur inconnue créerait une
  // ligne orpheline, qui n'autorise rien mais encombre la table.
  if (!Object.values(FEATURE_KEYS).includes(featureKey as FeatureKey)) {
    throw new Error(`Fonctionnalité inconnue : ${featureKey}`);
  }

  // Retirer « Paramètres » à son propre rôle, c'est se verrouiller dehors :
  // plus aucun écran ne permettrait de revenir en arrière.
  if (featureKey === FEATURE_KEYS.PARAMETRES && !canAccess && roleId === user.roleId) {
    throw new Error("Tu ne peux pas retirer l'accès aux Paramètres à ton propre rôle.");
  }

  await prisma.featurePermission.upsert({
    where: { roleId_featureKey: { roleId, featureKey } },
    create: { roleId, featureKey, canAccess },
    update: { canAccess },
  });
  await revalidateTenant("/parametres");
}
export async function createUser(formData: FormData) {
  // roleId vient du formulaire : sans garde, n'importe qui se fabrique un
  // compte Manager.
  await assertFeature(FEATURE_KEYS.PARAMETRES);
  const prisma = await tenantDb();

  const name = str(formData.get("name"));
  const email = str(formData.get("email")).toLowerCase();
  const password = str(formData.get("password"));
  const roleId = str(formData.get("roleId"));
  const collaboratorId = str(formData.get("collaboratorId")) || null;

  // roleId arrive du formulaire : on le valide avant de créer quoi que ce soit
  // chez Clerk, sinon la violation de clé étrangère survient une fois le compte
  // déjà émis.
  const role = await prisma.role.findUnique({ where: { id: roleId } });
  if (!role) throw new Error("Rôle inconnu");

  // Clerk fait autorité sur l'authentification : on le crée en premier. Si la
  // création échoue (email déjà pris, mot de passe refusé), on s'arrête avant
  // d'insérer une ligne User qui ne pourrait jamais se connecter.
  const [firstName, ...rest] = name.split(/\s+/).filter(Boolean);
  const client = await clerkClient();

  let clerkUserId: string;
  try {
    const created = await client.users.createUser({
      emailAddress: [email],
      password,
      firstName: firstName ?? name,
      lastName: rest.join(" ") || undefined,
    });
    clerkUserId = created.id;
  } catch (err) {
    const detail = isClerkAPIResponseError(err)
      ? err.errors.map((e) => e.longMessage ?? e.message).join(" ")
      : "Erreur inattendue.";
    throw new Error(`Création du compte impossible : ${detail}`);
  }

  // passwordHash est NOT NULL en base mais n'authentifie plus rien depuis le
  // passage à Clerk. On y met une valeur inutilisable plutôt que le vrai mot
  // de passe, pour ne pas entretenir deux copies du secret.
  const passwordHash = await bcrypt.hash(randomUUID(), 10);

  try {
    await prisma.user.create({
      data: { name, email, clerkUserId, passwordHash, roleId, collaboratorId },
    });
  } catch (err) {
    // Sans cette compensation, le compte Clerk survit sans ligne User : la
    // personne peut se connecter mais requireSession() lève à chaque page, et
    // l'email reste pris chez Clerk, donc impossible de la recréer.
    await client.users.deleteUser(clerkUserId).catch(() => {});
    throw new Error(
      `Utilisateur non créé (email ou collaborateur déjà utilisé). ` +
        `Le compte Clerk a été annulé, tu peux réessayer.`
    );
  }
  await revalidateTenant("/parametres");
}
