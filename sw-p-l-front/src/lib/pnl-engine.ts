// ============================================================================
// MOTEUR DE CALCUL DU P&L (v2)
// ============================================================================
// Entrées :
// - contracts : tous les MonthlyContract du mois, avec leurs MissionLine
//   (CA d'une mission = tjm * jours ; CA d'un contrat = somme de ses
//   missions ; CA du mois = somme de tous les contrats de tous les
//   collaborateurs)
// - charges / indirect : identique à v1
// - overrides : Record<lineKey, number> — une correction manuelle remplace
//   la valeur calculée pour CETTE ligne CE mois-ci. Le reste de l'app (tous
//   les totaux qui en dépendent) se recalcule automatiquement à partir de la
//   valeur corrigée : c'est tout l'intérêt de "resolve()" ci-dessous.
//
// Hypothèses posées (documentées, modifiables ici uniquement) :
// - Répartition fixe/variable : contrat CDI = fixe, PORTAGE/STT = variable.
// - EBITDA = avant dotations aux amortissements (norme standard) ; EBIT les
//   inclut.
// ============================================================================

import { DEFAULT_TAUX_IS } from "./constants";

export type CollaboratorType = "CDI" | "PORTAGE" | "STT";

export interface MissionInput {
  tjm: number;
  jours: number;
}
export interface ContractInput {
  type: CollaboratorType;
  salaireNet: number;
  chargeSociale: number;
  coutTotal: number;
  provisionConges: number;
  provisionRtt: number;
  missions: MissionInput[];
}
export interface ChargeRow {
  category: string;
  amount: number;
}
export interface IndirectRow {
  lineCode: string;
  amount: number;
}
export interface MonthlyRawData {
  month: string;
  contracts: ContractInput[];
  charges: ChargeRow[];
  indirect: IndirectRow[];
}

function sum(nums: number[]): number {
  return nums.reduce((a, b) => a + b, 0);
}
function pct(numerator: number, denominator: number): number {
  return denominator ? numerator / denominator : 0;
}
function chargeSum(charges: ChargeRow[], category: string): number {
  return sum(charges.filter((c) => c.category === category).map((c) => c.amount));
}
function indirectSum(indirect: IndirectRow[], lineCode: string): number {
  return sum(indirect.filter((i) => i.lineCode === lineCode).map((i) => i.amount));
}
export function missionCa(m: MissionInput): number {
  return (m.tjm || 0) * (m.jours || 0);
}
export function contractCa(c: ContractInput): number {
  return sum(c.missions.map(missionCa));
}

export interface PnlResult {
  month: string;
  chiffreAffaireOperationnel: number;
  salairesFixeDirect: number;
  salairesVariableDirect: number;
  chargesSocialesDirect: number;
  provisionCongesPayes: number;
  cumulProvisionCongesPayes: number;
  provisionRtt: number;
  cumulProvisionRtt: number;
  autresDepenses: number;
  sousTraitanceFreelance: number;
  loyersEtChargesLocatives: number;
  depensesCommunication: number;
  honorairesRecrutement: number;
  depensesVehicules: number;
  depensesFormation: number;
  autresCouts: number;
  impotsTaxesOfii: number;
  coutDirect: number;
  margeOperationnelle: number;
  tauxMargeOperationnelle: number;
  salairesFixeIndirect: number;
  salairesVariableIndirect: number;
  chargesSocialesIndirect: number;
  provisionCongesRttIndirect: number;
  chargesSocCongesRttIndirect: number;
  depenseFrSalaireDirigeant: number;
  depenseFrSousTraitance: number;
  depenseFrManagementFees: number;
  depensesFrTotal: number;
  impotsEtTaxes: number;
  dotationsAmortissements: number;
  chargesExternes: number;
  tauxChargesExterne: number;
  coutsIndirects: number;
  tauxCoutsIndirects: number;
  ebitda: number;
  tauxEbitda: number;
  ebit: number;
  tauxEbit: number;
  chargesFinancieres: number;
  produitsFinanciers: number;
  resultatFinancier: number;
  participationSalaries: number;
  impotsSurSocietes: number;
  regularisationExerciceAnterieur: number;
  resultatNet: number;
  tauxResultatNet: number;
  // Pour chaque ligne overridable : la valeur brute calculée (avant correction)
  // et si une correction est actuellement appliquée. Utilisé par l'UI pour
  // afficher l'icône ⌨/Σ/✎ et le message "correction appliquée".
  overridden: Record<string, boolean>;
  calculatedRaw: Record<string, number>;
}

export function computeMonthlyPnl(
  data: MonthlyRawData,
  cumulProvisionCongesAvant: number,
  cumulProvisionRttAvant: number,
  overrides: Record<string, number> = {},
  tauxIs: number = DEFAULT_TAUX_IS
): PnlResult {
  const { contracts, charges, indirect } = data;
  const overridden: Record<string, boolean> = {};
  const calculatedRaw: Record<string, number> = {};

  // resolve(key, rawValue) : applique la correction manuelle si elle existe,
  // sinon retourne la valeur calculée. Trace les deux pour l'UI.
  function resolve(key: string, raw: number): number {
    calculatedRaw[key] = raw;
    if (overrides[key] !== undefined) {
      overridden[key] = true;
      return overrides[key];
    }
    overridden[key] = false;
    return raw;
  }

  const chiffreAffaireOperationnel = sum(contracts.map(contractCa));

  const salairesFixeDirectRaw = sum(contracts.filter((c) => c.type === "CDI").map((c) => c.salaireNet));
  const salairesVariableDirectRaw = sum(contracts.filter((c) => c.type !== "CDI").map((c) => c.salaireNet));
  const chargesSocialesDirectRaw = sum(contracts.map((c) => c.chargeSociale));
  const provisionCongesPayesRaw = sum(contracts.map((c) => c.provisionConges));
  const provisionRttRaw = sum(contracts.map((c) => c.provisionRtt));

  const salairesFixeDirect = resolve("salairesFixeDirect", salairesFixeDirectRaw);
  const salairesVariableDirect = resolve("salairesVariableDirect", salairesVariableDirectRaw);
  const chargesSocialesDirect = resolve("chargesSocialesDirect", chargesSocialesDirectRaw);
  const provisionCongesPayes = resolve("provisionCongesPayes", provisionCongesPayesRaw);
  const provisionRtt = resolve("provisionRtt", provisionRttRaw);
  const cumulProvisionCongesPayes = cumulProvisionCongesAvant + provisionCongesPayes;
  const cumulProvisionRtt = resolve("cumulProvisionRtt", cumulProvisionRttAvant + provisionRtt);

  const autresDepenses = resolve("autresDepenses", chargeSum(charges, "AUTRES_DEPENSES"));
  const sousTraitanceFreelance = resolve("sousTraitanceFreelance", chargeSum(charges, "SOUS_TRAITANCE"));
  const loyersEtChargesLocatives = resolve("loyersEtChargesLocatives", chargeSum(charges, "LOYERS"));
  const depensesCommunication = resolve("depensesCommunication", chargeSum(charges, "COMMUNICATION"));
  const honorairesRecrutement = resolve("honorairesRecrutement", chargeSum(charges, "HONORAIRES_RECRUTEMENT"));
  const depensesVehicules = resolve("depensesVehicules", chargeSum(charges, "VEHICULES"));
  const depensesFormation = resolve("depensesFormation", chargeSum(charges, "FORMATION"));
  const autresCouts = resolve("autresCouts", chargeSum(charges, "AUTRES_COUTS"));
  const impotsTaxesOfii = resolve("impotsTaxesOfii", chargeSum(charges, "IMPOTS_TAXES_OFII"));

  const coutDirect =
    salairesFixeDirect + salairesVariableDirect + chargesSocialesDirect + provisionCongesPayes + provisionRtt +
    autresDepenses + sousTraitanceFreelance + loyersEtChargesLocatives + depensesCommunication +
    honorairesRecrutement + depensesVehicules + depensesFormation + autresCouts + impotsTaxesOfii;

  const margeOperationnelle = chiffreAffaireOperationnel - coutDirect;
  const tauxMargeOperationnelle = pct(margeOperationnelle, chiffreAffaireOperationnel);

  const salairesFixeIndirect = resolve("salairesFixeIndirect", indirectSum(indirect, "SALAIRE_FIXE_STRUCTURE"));
  const salairesVariableIndirect = resolve("salairesVariableIndirect", indirectSum(indirect, "SALAIRE_VARIABLE_STRUCTURE"));
  const chargesSocialesIndirect = resolve("chargesSocialesIndirect", indirectSum(indirect, "CHARGES_SOCIALES_STRUCTURE"));
  const provisionCongesRttIndirect = resolve("provisionCongesRttIndirect", indirectSum(indirect, "PROVISION_CONGES_RTT_STRUCTURE"));
  const chargesSocCongesRttIndirect = resolve("chargesSocCongesRttIndirect", indirectSum(indirect, "CHARGES_SOC_CONGES_RTT_STRUCTURE"));
  const depenseFrSalaireDirigeant = resolve("depenseFrSalaireDirigeant", indirectSum(indirect, "DEPENSE_FR_SALAIRE_DIRIGEANT"));
  const depenseFrSousTraitance = resolve("depenseFrSousTraitance", indirectSum(indirect, "DEPENSE_FR_SOUS_TRAITANCE"));
  const depenseFrManagementFees = resolve("depenseFrManagementFees", indirectSum(indirect, "DEPENSE_FR_MANAGEMENT_FEES"));
  const depensesFrTotal = depenseFrSalaireDirigeant + depenseFrSousTraitance + depenseFrManagementFees;
  const impotsEtTaxes = resolve("impotsEtTaxes", indirectSum(indirect, "IMPOTS_ET_TAXES"));
  const dotationsAmortissements = resolve("dotationsAmortissements", indirectSum(indirect, "DOTATIONS_AMORTISSEMENTS"));

  const chargesExternes = depensesFrTotal + impotsEtTaxes;
  const tauxChargesExterne = pct(chargesExternes, chiffreAffaireOperationnel);
  const salairesEtChargesIndirectTotal =
    salairesFixeIndirect + salairesVariableIndirect + chargesSocialesIndirect + provisionCongesRttIndirect + chargesSocCongesRttIndirect;
  const coutsIndirects = salairesEtChargesIndirectTotal + chargesExternes;
  const tauxCoutsIndirects = pct(coutsIndirects, chiffreAffaireOperationnel);

  const ebitda = margeOperationnelle - coutsIndirects;
  const tauxEbitda = pct(ebitda, chiffreAffaireOperationnel);
  const ebit = ebitda - dotationsAmortissements;
  const tauxEbit = pct(ebit, chiffreAffaireOperationnel);

  const chargesFinancieres = resolve("chargesFinancieres", indirectSum(indirect, "CHARGES_FINANCIERES"));
  const produitsFinanciers = resolve("produitsFinanciers", indirectSum(indirect, "PRODUITS_FINANCIERS"));
  const resultatFinancier = produitsFinanciers - chargesFinancieres;
  const participationSalaries = resolve("participationSalaries", indirectSum(indirect, "PARTICIPATION_SALARIES"));
  const regularisationExerciceAnterieur = resolve("regularisationExerciceAnterieur", indirectSum(indirect, "REGULARISATION_EXERCICE_ANTERIEUR"));

  const resultatAvantIs = ebit + resultatFinancier - participationSalaries + regularisationExerciceAnterieur;
  const impotsSurSocietes = Math.max(0, resultatAvantIs) * tauxIs;
  const resultatNet = resultatAvantIs - impotsSurSocietes;
  const tauxResultatNet = pct(resultatNet, chiffreAffaireOperationnel);

  return {
    month: data.month, chiffreAffaireOperationnel, salairesFixeDirect, salairesVariableDirect, chargesSocialesDirect,
    provisionCongesPayes, cumulProvisionCongesPayes, provisionRtt, cumulProvisionRtt, autresDepenses,
    sousTraitanceFreelance, loyersEtChargesLocatives, depensesCommunication, honorairesRecrutement,
    depensesVehicules, depensesFormation, autresCouts, impotsTaxesOfii, coutDirect, margeOperationnelle,
    tauxMargeOperationnelle, salairesFixeIndirect, salairesVariableIndirect, chargesSocialesIndirect,
    provisionCongesRttIndirect, chargesSocCongesRttIndirect, depenseFrSalaireDirigeant, depenseFrSousTraitance,
    depenseFrManagementFees, depensesFrTotal, impotsEtTaxes, dotationsAmortissements, chargesExternes,
    tauxChargesExterne, coutsIndirects, tauxCoutsIndirects, ebitda, tauxEbitda, ebit, tauxEbit,
    chargesFinancieres, produitsFinanciers, resultatFinancier, participationSalaries, impotsSurSocietes,
    regularisationExerciceAnterieur, resultatNet, tauxResultatNet, overridden, calculatedRaw,
  };
}

export function collaboratorShareOfRevenue(collabCa: number, totalCa: number): number {
  return pct(collabCa, totalCa);
}

// ============================================================================
// AGRÉGATION MULTI-MOIS
// ============================================================================
// Additionne une série de P&L mensuels en un seul résultat (vue annuelle).
// Trois familles de lignes ne s'additionnent pas de la même façon :
//
// - les montants : somme pure ;
// - les taux (`taux*`) : ils se recalculent sur les totaux agrégés. Sommer six
//   pourcentages donnerait 180 % de marge ;
// - les cumuls de provisions (`cumul*`) : ils sont déjà cumulatifs depuis le
//   début de l'historique, on prend donc la valeur du dernier mois de la série.
//
// L'IS reste la somme des IS mensuels, cohérente avec le résultat net sommé —
// c'est bien le même chiffre que celui lu mois par mois dans le P&L détaillé.
// ============================================================================

/** Lignes déjà cumulatives : prendre le dernier mois, jamais la somme. */
const CUMULATIVE_KEYS = ["cumulProvisionCongesPayes", "cumulProvisionRtt"] as const;

export function aggregatePnl(series: PnlResult[], month: string): PnlResult {
  const empty: MonthlyRawData = { month, contracts: [], charges: [], indirect: [] };
  if (series.length === 0) return computeMonthlyPnl(empty, 0, 0);

  const first = series[0];
  const last = series[series.length - 1];
  const out = computeMonthlyPnl(empty, 0, 0);

  const writable = out as unknown as Record<string, unknown>;
  for (const key of Object.keys(first) as (keyof PnlResult)[]) {
    if (typeof first[key] !== "number") continue;
    writable[key] = series.reduce((acc, p) => acc + (p[key] as number), 0);
  }

  for (const key of CUMULATIVE_KEYS) out[key] = last[key];

  const ca = out.chiffreAffaireOperationnel;
  out.tauxMargeOperationnelle = pct(out.margeOperationnelle, ca);
  out.tauxChargesExterne = pct(out.chargesExternes, ca);
  out.tauxCoutsIndirects = pct(out.coutsIndirects, ca);
  out.tauxEbitda = pct(out.ebitda, ca);
  out.tauxEbit = pct(out.ebit, ca);
  out.tauxResultatNet = pct(out.resultatNet, ca);

  // Une ligne est signalée comme corrigée dès qu'un mois de la série l'a été.
  out.overridden = {};
  out.calculatedRaw = {};
  for (const p of series) {
    for (const [key, flag] of Object.entries(p.overridden)) {
      out.overridden[key] = out.overridden[key] || flag;
    }
    for (const [key, value] of Object.entries(p.calculatedRaw)) {
      out.calculatedRaw[key] = (out.calculatedRaw[key] ?? 0) + value;
    }
  }

  out.month = month;
  return out;
}
