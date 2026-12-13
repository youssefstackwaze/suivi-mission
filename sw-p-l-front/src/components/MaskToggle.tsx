"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { IconButton } from "./ui";

export const MASK_STORAGE_KEY = "pnl:mask-amounts";

/**
 * Masque les montants affichés à l'écran.
 *
 * Le marqueur est posé sur <html> plutôt que transmis par un contexte React :
 * le masquage est purement visuel, la règle CSS vit dans globals.css, et cela
 * évite de faire descendre un état à travers tout l'arbre de composants.
 *
 * À quoi ça sert : montrer un écran en réunion, ou travailler sans exposer les
 * salaires à qui passe derrière. Ce n'est PAS une protection des données — la
 * valeur reste dans la page et dans la base, et le survol la révèle.
 */
export default function MaskToggle() {
  const [masked, setMasked] = useState(false);

  // L'état initial est posé par le script inline du layout, avant le premier
  // rendu. Ici on ne fait que le relire, pour que l'icône corresponde.
  useEffect(() => {
    setMasked(document.documentElement.dataset.masked === "true");
  }, []);

  function toggle() {
    const next = !masked;
    setMasked(next);
    document.documentElement.dataset.masked = String(next);

    // Dans une fenêtre privée ou avec les cookies bloqués, l'écriture lève :
    // le masquage doit continuer de fonctionner pour la session en cours.
    try {
      localStorage.setItem(MASK_STORAGE_KEY, next ? "1" : "0");
    } catch {
      /* préférence non mémorisée, sans conséquence */
    }
  }

  return (
    <IconButton
      label={masked ? "Afficher les montants" : "Masquer les montants"}
      onClick={toggle}
      className={masked ? "text-signal-400" : "hover:text-mist-100"}
    >
      {masked ? <EyeOff size={16} /> : <Eye size={16} />}
    </IconButton>
  );
}
