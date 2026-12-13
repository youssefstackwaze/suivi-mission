"use server";

import { readFile } from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { clerkClient } from "@clerk/nextjs/server";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { revalidatePath } from "next/cache";
import { assertPlatformAdmin } from "./platform-admin";
import { platformDb } from "./platform";
import { prismaFor, assertSafeSchemaName } from "./prisma";
import { ALL_FEATURES, FEATURE_KEYS } from "./constants";


function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

// Postgres refuse plusieurs commandes dans une instruction préparée (erreur
// 42601), et c'est ce que fait $executeRawUnsafe. Le gabarit en contient une
// trentaine : il faut donc les jouer une par une.
//
// Exécution séquentielle plutôt qu'en transaction : les 48 instructions sur une
// base distante dépassent le délai des transactions interactives de Prisma. La
// garantie d'atomicité vient de l'appelant, qui supprime le schéma entier en
// cas d'échec — le résultat est le même, sans transaction longue sur un pool.
async function applyDdl(db: ReturnType<typeof prismaFor>, ddl: string) {
  const statements = ddl
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const statement of statements) {
    await db.$executeRawUnsafe(statement);
  }
}

// Rôles et permissions de départ. Sans eux, hasFeatureAccess ne renvoie rien
// et la société est inaccessible dès la première connexion.
async function bootstrapTenant(db: ReturnType<typeof prismaFor>) {
  const manager = await db.role.create({ data: { name: "Manager" } });
  const commercial = await db.role.create({ data: { name: "Commercial" } });
  const rh = await db.role.create({ data: { name: "RH & Recrutement" } });
  const consultant = await db.role.create({ data: { name: "Consultant" } });

  const grants: [string, readonly string[]][] = [
    [manager.id, ALL_FEATURES],
    [commercial.id, [FEATURE_KEYS.DASHBOARD, FEATURE_KEYS.RESSOURCES, FEATURE_KEYS.EQUIPE_COMMERCIAL]],
    [rh.id, [FEATURE_KEYS.DASHBOARD, FEATURE_KEYS.RESSOURCES, FEATURE_KEYS.EQUIPE_RH]],
    [consultant.id, [FEATURE_KEYS.RESSOURCES]],
  ];

  for (const [roleId, features] of grants) {
    await db.featurePermission.createMany({
      data: ALL_FEATURES.map((f) => ({ roleId, featureKey: f, canAccess: features.includes(f) })),
    });
  }

  await db.setting.create({ data: { key: "JOURS_OUVRES_ANNUEL", value: "218" } });
  return manager;
}

export async function createCompany(formData: FormData) {
  await assertPlatformAdmin();

  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Nom de la société requis");

  const slug = slugify(name);
  if (!slug) throw new Error("Le nom ne produit aucun identifiant d'URL valide");

  const schemaName = `soc_${slug.replace(/-/g, "_")}`;
  // Postgres ne permet pas de lier un nom de schéma en paramètre : la seule
  // défense contre l'injection est cette liste blanche, sur une valeur que
  // nous construisons nous-mêmes plutôt que de la prendre du formulaire.
  assertSafeSchemaName(schemaName);

  const existing = await platformDb.company.findFirst({ where: { OR: [{ slug }, { schemaName }] } });
  if (existing) throw new Error(`La société « ${name} » existe déjà.`);

  await platformDb.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`);

  const ddl = await readFile(path.join(process.cwd(), "prisma", "tenant-template.sql"), "utf8");
  const db = prismaFor(schemaName);

  try {
    await applyDdl(db, ddl);
    await bootstrapTenant(db);
    await platformDb.company.create({ data: { name, slug, schemaName } });
  } catch (err) {
    // Sans ce nettoyage, un échec laisse un schéma orphelin qui bloque toute
    // nouvelle tentative sous le même nom.
    await platformDb.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`).catch(() => {});
    throw err;
  }

  revalidatePath("/admin");
}

export async function createCompanyAdmin(formData: FormData) {
  await assertPlatformAdmin();

  const companyId = String(formData.get("companyId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const company = await platformDb.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Société inconnue");

  const db = prismaFor(company.schemaName);
  const manager = await db.role.findUnique({ where: { name: "Manager" } });
  if (!manager) throw new Error("Le rôle Manager est absent de cette société.");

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

  try {
    // passwordHash est NOT NULL en base mais n'authentifie plus rien depuis le
    // passage à Clerk : on y met une valeur inutilisable.
    const passwordHash = await bcrypt.hash(randomUUID(), 10);
    await db.user.create({
      data: { name, email, clerkUserId, passwordHash, roleId: manager.id },
    });
    await platformDb.membership.create({ data: { clerkUserId, companyId: company.id } });
  } catch (err) {
    // Sans cette compensation, le compte Clerk survit sans rattachement : la
    // personne peut se connecter mais n'appartient à aucune société, et son
    // email reste pris chez Clerk donc impossible de la recréer.
    await client.users.deleteUser(clerkUserId).catch(() => {});
    throw new Error("Administrateur non créé (email déjà utilisé ?). Le compte Clerk a été annulé.");
  }

  revalidatePath("/admin");
}
