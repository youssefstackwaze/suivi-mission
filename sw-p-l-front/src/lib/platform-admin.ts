import { auth } from "@clerk/nextjs/server";
import { cache } from "react";

// Le super-admin ne peut pas être un rôle en base : les rôles vivent dans le
// schéma d'UNE société, et il faut savoir qui est super-admin avant même
// d'avoir choisi un schéma. D'où une liste d'identifiants Clerk en variable
// d'environnement, lue hors de toute société.
//
// Module distinct de platform-actions.ts, qui est "use server" : ce contrôle
// est aussi appelé depuis la résolution du tenant, qui n'est pas une action.
function allowedIds(): string[] {
  return (process.env.PLATFORM_ADMIN_CLERK_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export const isPlatformAdmin = cache(async (): Promise<boolean> => {
  const { userId } = await auth();
  return !!userId && allowedIds().includes(userId);
});

export async function assertPlatformAdmin(): Promise<string> {
  const { userId } = await auth();
  if (!userId) throw new Error("Non authentifié");
  if (!allowedIds().includes(userId)) {
    throw new Error("Action réservée au super-administrateur.");
  }
  return userId;
}
