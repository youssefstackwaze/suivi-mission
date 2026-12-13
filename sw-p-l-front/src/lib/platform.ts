import { PrismaClient } from ".prisma/platform";

// Client du schéma de contrôle : registre des sociétés et rattachements.
// Distinct du client applicatif, qui lui est lié au schéma d'UNE société.
const globalForPlatform = globalThis as unknown as { platformDb: PrismaClient | undefined };

export const platformDb = globalForPlatform.platformDb ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPlatform.platformDb = platformDb;
