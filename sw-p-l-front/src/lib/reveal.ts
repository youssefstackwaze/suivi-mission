import { auth } from "@clerk/nextjs/server";
import { cache } from "react";

// Ancienneté maximale de la saisie du mot de passe, en minutes. Au-delà, il
// faut le ressaisir.
export const REVEAL_WINDOW_MINUTES = 15;

/**
 * L'utilisateur a-t-il confirmé son identité assez récemment pour qu'on lui
 * envoie les montants ?
 *
 * Le contrôle porte sur `fva` (factor verification age), une valeur portée par
 * le token de session Clerk : aucune requête réseau, aucune table à tenir.
 *
 * Ce booléen sert à décider si l'on CALCULE les montants, pas à les masquer
 * après coup. C'est la différence entre un vrai verrou et un verrou de façade :
 * un chiffre envoyé au navigateur reste lisible dans la charge utile, quel que
 * soit le style appliqué par-dessus.
 */
export const canRevealAmounts = cache(async (): Promise<boolean> => {
  const { userId, has } = await auth();
  if (!userId) return false;

  return has({
    reverification: { level: "first_factor", afterMinutes: REVEAL_WINDOW_MINUTES },
  });
});
