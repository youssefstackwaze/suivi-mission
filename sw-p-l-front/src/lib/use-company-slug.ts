"use client";

import { usePathname } from "next/navigation";

// Slug de la société courante, lu depuis l'URL.
//
// Tous les écrans applicatifs vivent sous /{societe}/…, donc le premier segment
// est toujours le slug. Le lire ici évite de faire descendre la valeur en prop
// à travers toute l'arborescence de composants.
export function useCompanySlug(): string {
  const pathname = usePathname();
  return pathname.split("/")[1] ?? "";
}

// Chemin relatif à la société : /cabinet/ressources devient /ressources.
//
// Tout ce qui raisonne sur la route — titre de la barre du haut, sélecteur de
// période, détection d'une fiche de détail — doit comparer CE chemin et non le
// pathname brut, qui porte maintenant le segment de société en tête.
export function useCompanyPath(): string {
  const pathname = usePathname();
  const rest = pathname.split("/").filter(Boolean).slice(1);
  return "/" + rest.join("/");
}
