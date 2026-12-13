import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { cache } from "react";
import type { PrismaClient } from "@prisma/client";
import { platformDb } from "./platform";
import { isPlatformAdmin } from "./platform-admin";
import { prismaFor } from "./prisma";
import { COMPANY_HEADER } from "./tenant-header";

export { COMPANY_HEADER };

export type Tenant = {
  companyId: string;
  companyName: string;
  slug: string;
  db: PrismaClient;
};

// Le slug vient de l'URL, posé en en-tête par le middleware. Les server actions
// n'ont pas accès aux params de route : l'en-tête est le seul canal commun aux
// pages et aux actions.
function slugFromRequest(): string | null {
  return headers().get(COMPANY_HEADER);
}

// Résout la société de la requête courante et vérifie que l'utilisateur en est
// membre.
//
// Le slug de l'URL ne prouve rien par lui-même : n'importe qui peut taper
// /concurrent/pnl. C'est le rattachement en base qui autorise, pas l'URL.
export const getTenant = cache(async (): Promise<Tenant> => {
  // Le slug se lit AVANT auth(), et cet ordre compte. Le matcher du middleware
  // exclut les chemins contenant un point (fichiers statiques) : une requête
  // comme /favicon.ico ne passe donc pas par clerkMiddleware, mais retombe
  // quand même sur la route dynamique [company] faute de fichier. Appeler
  // auth() là lève « Clerk can't detect usage of clerkMiddleware() » et rend un
  // 500. Sans en-tête, il n'y a pas de société : c'est un 404, pas une erreur.
  const slug = slugFromRequest();
  if (!slug) notFound();

  const { userId } = await auth();
  if (!userId) redirect("/login");

  // Le super-admin n'est membre d'aucune société en particulier : il les voit
  // toutes. Son accès se résout donc par le slug seul, sans rattachement.
  if (await isPlatformAdmin()) {
    const company = await platformDb.company.findUnique({ where: { slug } });
    if (!company) notFound();

    return {
      companyId: company.id,
      companyName: company.name,
      slug: company.slug,
      db: prismaFor(company.schemaName),
    };
  }

  const membership = await platformDb.membership.findUnique({
    where: { clerkUserId: userId },
    include: { company: true },
  });

  // Non membre, ou membre d'une AUTRE société : 404 dans les deux cas. Un
  // message distinct permettrait de deviner quelles sociétés existent.
  if (!membership || membership.company.slug !== slug) notFound();

  return {
    companyId: membership.company.id,
    companyName: membership.company.name,
    slug: membership.company.slug,
    db: prismaFor(membership.company.schemaName),
  };
});

// Raccourci : la très grande majorité des appelants ne veut que le client.
export async function tenantDb(): Promise<PrismaClient> {
  return (await getTenant()).db;
}

// Société d'un utilisateur, sans exiger de slug dans l'URL — sert à rediriger
// vers sa société après connexion.
export const getMyCompany = cache(async () => {
  const { userId } = await auth();
  if (!userId) return null;

  const membership = await platformDb.membership.findUnique({
    where: { clerkUserId: userId },
    include: { company: true },
  });

  if (membership) return membership.company;

  // Super-admin sans rattachement : on l'envoie sur la première société plutôt
  // que dans le vide — il a accès à toutes de toute façon.
  if (await isPlatformAdmin()) {
    return platformDb.company.findFirst({ orderBy: { createdAt: "asc" } });
  }

  return null;
});
