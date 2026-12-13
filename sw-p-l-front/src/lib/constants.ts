// Libellés affichés dans l'UI, mappés sur les enums Prisma.

export const COLLABORATOR_TYPE_LABEL: Record<string, string> = {
  CDI: "Interne (CDI)",
  PORTAGE: "Portage",
  STT: "STT",
};

export const CHARGE_CATEGORY_LABEL: Record<string, string> = {
  AUTRES_DEPENSES: "Autres dépenses",
  SOUS_TRAITANCE: "Sous-traitance (freelance & partenaire)",
  LOYERS: "Loyers et charges locatives",
  COMMUNICATION: "Dépenses de communication",
  HONORAIRES_RECRUTEMENT: "Honoraires et recrutement",
  VEHICULES: "Dépenses liées aux véhicules",
  FORMATION: "Dépenses de formation",
  AUTRES_COUTS: "Autres coûts",
  IMPOTS_TAXES_OFII: "Impôts et taxes (OFII) par AT",
};

export const CHARGE_CATEGORY_ORDER = [
  "AUTRES_DEPENSES",
  "SOUS_TRAITANCE",
  "LOYERS",
  "COMMUNICATION",
  "HONORAIRES_RECRUTEMENT",
  "VEHICULES",
  "FORMATION",
  "AUTRES_COUTS",
  "IMPOTS_TAXES_OFII",
] as const;

export const INDIRECT_LINE_LABEL: Record<string, string> = {
  SALAIRE_FIXE_STRUCTURE: "Salaires (part fixe)",
  SALAIRE_VARIABLE_STRUCTURE: "Salaires (part variable)",
  CHARGES_SOCIALES_STRUCTURE: "Charges sociales",
  PROVISION_CONGES_RTT_STRUCTURE: "Provisions congés payés & RTT",
  CHARGES_SOC_CONGES_RTT_STRUCTURE: "Charges soc. sur congés payés & RTT",
  DEPENSE_FR_SALAIRE_DIRIGEANT: "Salaire dirigeant",
  DEPENSE_FR_SOUS_TRAITANCE: "Sous-traitance",
  DEPENSE_FR_MANAGEMENT_FEES: "Management fees",
  IMPOTS_ET_TAXES: "Impôts et taxes",
  DOTATIONS_AMORTISSEMENTS: "Dotations aux amortissements",
  CHARGES_FINANCIERES: "Charges financières",
  PRODUITS_FINANCIERS: "Produits financiers",
  PARTICIPATION_SALARIES: "Participation des salariés",
  REGULARISATION_EXERCICE_ANTERIEUR: "Régularisation exercice antérieur",
};

export const INDIRECT_LINE_ORDER = [
  "SALAIRE_FIXE_STRUCTURE",
  "SALAIRE_VARIABLE_STRUCTURE",
  "CHARGES_SOCIALES_STRUCTURE",
  "PROVISION_CONGES_RTT_STRUCTURE",
  "CHARGES_SOC_CONGES_RTT_STRUCTURE",
  "DEPENSE_FR_SALAIRE_DIRIGEANT",
  "DEPENSE_FR_SOUS_TRAITANCE",
  "DEPENSE_FR_MANAGEMENT_FEES",
  "IMPOTS_ET_TAXES",
  "DOTATIONS_AMORTISSEMENTS",
] as const;

export const DEFAULT_TAUX_IS = 0.25;
export const DEFAULT_JOURS_OUVRES_ANNUEL = 218;

// ---------------------------------------------------------------------------
// RBAC — fonctionnalités déclarées une fois ici. La page Paramètres et les
// vérifications d'accès (requireFeature) lisent cette liste : ajouter une
// fonctionnalité future = un ajout ici, pas une migration de base.
// ---------------------------------------------------------------------------
export const FEATURE_KEYS = {
  DASHBOARD: "dashboard",
  RESSOURCES: "ressources",
  SAISIE: "saisie",
  PNL: "pnl",
  EQUIPE_COMMERCIAL: "equipe_commercial",
  EQUIPE_RH: "equipe_rh",
  PARAMETRES: "parametres",
  // Désactiver ou supprimer un collaborateur dépasse la saisie courante :
  // c'est une décision de gestion, réservée par défaut au Manager.
  COLLABORATEURS_GESTION: "collaborateurs_gestion",
} as const;
export type FeatureKey = (typeof FEATURE_KEYS)[keyof typeof FEATURE_KEYS];

// Liste des fonctionnalités, dérivée des clés — sert au provisionnement d'une
// nouvelle société et à la matrice de Paramètres, qui doivent couvrir les mêmes
// fonctionnalités sans qu'on ait à les tenir à jour à deux endroits.
export const ALL_FEATURES: FeatureKey[] = Object.values(FEATURE_KEYS);

export const FEATURE_LABEL: Record<string, string> = {
  [FEATURE_KEYS.DASHBOARD]: "Dashboard",
  [FEATURE_KEYS.RESSOURCES]: "Ressources",
  [FEATURE_KEYS.SAISIE]: "Saisie du mois",
  [FEATURE_KEYS.PNL]: "P&L final",
  [FEATURE_KEYS.EQUIPE_COMMERCIAL]: "Équipe — Commercial",
  [FEATURE_KEYS.EQUIPE_RH]: "Équipe — RH & Talent acquisition",
  [FEATURE_KEYS.PARAMETRES]: "Paramètres",
  [FEATURE_KEYS.COLLABORATEURS_GESTION]: "Collaborateurs — désactiver / supprimer",
};

export const NAV_ITEMS: { href: string; feature: FeatureKey; label: string }[] = [
  { href: "/", feature: FEATURE_KEYS.DASHBOARD, label: "Dashboard" },
  { href: "/ressources", feature: FEATURE_KEYS.RESSOURCES, label: "Ressources" },
  { href: "/saisie", feature: FEATURE_KEYS.SAISIE, label: "Saisie du mois" },
  { href: "/pnl", feature: FEATURE_KEYS.PNL, label: "P&L final" },
  { href: "/parametres", feature: FEATURE_KEYS.PARAMETRES, label: "Paramètres" },
];

// ---------------------------------------------------------------------------
// Dossier RH & suivi de mission
// ---------------------------------------------------------------------------
export const RH_EVENT_TYPE_LABEL: Record<string, string> = {
  DEMARRAGE: "Date de démarrage",
  AT: "Autorisation de travail (AT)",
  VISA: "Visa",
  VALIDITE: "Date de validité (titre/visa)",
  ENTRETIEN: "Entretien annuel",
  RENOUVELLEMENT: "Renouvellement de contrat",
  DEPART: "Date de départ",
  AUTRE: "Autre",
};
export const RH_EVENT_TYPES = Object.keys(RH_EVENT_TYPE_LABEL);

// ---------------------------------------------------------------------------
// Équipe — Objectifs : métriques hebdomadaires par type d'équipe
// ---------------------------------------------------------------------------
export const TEAM_METRICS: Record<"COMMERCIAL" | "RH", { key: string; label: string }[]> = {
  COMMERCIAL: [
    { key: "appels", label: "Appels" },
    { key: "rdvPartenaires", label: "RDV partenaires" },
    { key: "rdvClients", label: "RDV clients" },
    { key: "nouveauxClients", label: "Nouveaux clients ajoutés" },
  ],
  RH: [
    { key: "sourcing", label: "Sourcing effectués" },
    { key: "meetings", label: "Meetings réalisés" },
    { key: "at", label: "AT traités" },
    { key: "visa", label: "VISA traités" },
    { key: "suivi", label: "Suivis collaborateur faits" },
  ],
};
