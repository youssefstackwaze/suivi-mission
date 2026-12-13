import { PrismaClient } from "@prisma/client";

// Un client par schéma de société, mis en cache pour la durée du processus.
//
// Pourquoi pas un `SET search_path` sur un client unique : la connexion passe
// par un pool. En mode transaction, un search_path posé au niveau session peut
// survivre à la requête et servir la suivante — donc une autre société. Mettre
// le schéma dans l'URL de connexion rend cette fuite structurellement
// impossible : chaque client ne voit qu'un schéma, définitivement.
const globalForPrisma = globalThis as unknown as { tenantClients: Map<string, PrismaClient> | undefined };

const clients = globalForPrisma.tenantClients ?? new Map<string, PrismaClient>();

if (process.env.NODE_ENV !== "production") globalForPrisma.tenantClients = clients;

export function prismaFor(schemaName: string): PrismaClient {
  const cached = clients.get(schemaName);
  if (cached) return cached;

  const base = process.env.DATABASE_URL;
  if (!base) throw new Error("DATABASE_URL manquant");

  const url = new URL(base);

  // `schema` ne suffit PAS : Prisma ne l'utilise que pour le moteur de
  // migration, la session garde search_path = public. Vérifié à l'exécution —
  // sans le paramètre `options` ci-dessous, tous les clients « par société »
  // liraient et écriraient dans public, sans aucune isolation.
  //
  // `options` est transmis tel quel au serveur Postgres et fixe la variable de
  // session à l'ouverture de la connexion. Comme chaque société a sa propre
  // chaîne de connexion, elle a aussi son propre pool : le search_path ne peut
  // pas fuir d'une société à l'autre.
  url.searchParams.set("schema", schemaName);
  url.searchParams.set("options", `-c search_path=${schemaName}`);

  const client = new PrismaClient({ datasourceUrl: url.toString() });
  clients.set(schemaName, client);
  return client;
}

// Nom de schéma sûr pour l'interpolation dans un CREATE SCHEMA : Postgres ne
// permet pas de lier un identifiant en paramètre, la seule défense est une
// liste blanche stricte sur une valeur que nous construisons nous-mêmes.
export function assertSafeSchemaName(name: string) {
  if (!/^[a-z][a-z0-9_]{0,60}$/.test(name)) {
    throw new Error(`Nom de schéma invalide : ${name}`);
  }
}
