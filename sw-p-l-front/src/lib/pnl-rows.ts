import type { PnlResult } from "./pnl-engine";

export type DetailRow =
  | { kind: "editable"; lineKey: string; valueKey: keyof PnlResult; label: string; indent?: boolean }
  | { kind: "calc"; valueKey: keyof PnlResult; label: string }
  | { kind: "rateDetail"; valueKey: keyof PnlResult; label: string };

export type FlowRow =
  | { kind: "plain" | "rate" | "highlight"; valueKey: keyof PnlResult; label: string }
  | { kind: "group"; groupKey: "direct" | "indirect" | "financier"; totalKey: keyof PnlResult; label: string; detail: DetailRow[] };

export const PNL_FLOW: FlowRow[] = [
  { kind: "plain", valueKey: "chiffreAffaireOperationnel", label: "Chiffre d'affaires opérationnel" },
  {
    kind: "group",
    groupKey: "direct",
    totalKey: "coutDirect",
    label: "Coût direct",
    detail: [
      { kind: "editable", lineKey: "salairesFixeDirect", valueKey: "salairesFixeDirect", label: "Salaires (part fixe)" },
      { kind: "editable", lineKey: "salairesVariableDirect", valueKey: "salairesVariableDirect", label: "Salaires (part variable)" },
      { kind: "editable", lineKey: "chargesSocialesDirect", valueKey: "chargesSocialesDirect", label: "Charges sociales" },
      { kind: "editable", lineKey: "provisionCongesPayes", valueKey: "provisionCongesPayes", label: "Provisions congés payés" },
      { kind: "editable", lineKey: "provisionRtt", valueKey: "provisionRtt", label: "Provisions RTT" },
      { kind: "editable", lineKey: "cumulProvisionRtt", valueKey: "cumulProvisionRtt", label: "Cumul provisions RTT" },
      { kind: "editable", lineKey: "autresDepenses", valueKey: "autresDepenses", label: "Autres dépenses" },
      { kind: "editable", lineKey: "sousTraitanceFreelance", valueKey: "sousTraitanceFreelance", label: "Sous-traitance (freelance & partenaire)" },
      { kind: "editable", lineKey: "loyersEtChargesLocatives", valueKey: "loyersEtChargesLocatives", label: "Loyers et charges locatives" },
      { kind: "editable", lineKey: "depensesCommunication", valueKey: "depensesCommunication", label: "Dépenses de communication" },
      { kind: "editable", lineKey: "honorairesRecrutement", valueKey: "honorairesRecrutement", label: "Honoraires et recrutement" },
      { kind: "editable", lineKey: "depensesVehicules", valueKey: "depensesVehicules", label: "Dépenses liées aux véhicules" },
      { kind: "editable", lineKey: "depensesFormation", valueKey: "depensesFormation", label: "Dépenses de formation" },
      { kind: "editable", lineKey: "autresCouts", valueKey: "autresCouts", label: "Autres coûts" },
      { kind: "editable", lineKey: "impotsTaxesOfii", valueKey: "impotsTaxesOfii", label: "Impôts et taxes (OFII) par AT" },
    ],
  },
  { kind: "plain", valueKey: "margeOperationnelle", label: "Marge opérationnelle" },
  { kind: "rate", valueKey: "tauxMargeOperationnelle", label: "Taux marge opérationnelle" },
  {
    kind: "group",
    groupKey: "indirect",
    totalKey: "coutsIndirects",
    label: "Coûts indirects",
    detail: [
      { kind: "editable", lineKey: "salairesFixeIndirect", valueKey: "salairesFixeIndirect", label: "Salaires (part fixe)" },
      { kind: "editable", lineKey: "salairesVariableIndirect", valueKey: "salairesVariableIndirect", label: "Salaires (part variable)" },
      { kind: "editable", lineKey: "chargesSocialesIndirect", valueKey: "chargesSocialesIndirect", label: "Charges sociales" },
      { kind: "editable", lineKey: "provisionCongesRttIndirect", valueKey: "provisionCongesRttIndirect", label: "Provisions congés payés & RTT" },
      { kind: "editable", lineKey: "chargesSocCongesRttIndirect", valueKey: "chargesSocCongesRttIndirect", label: "Charges soc. sur congés payés & RTT" },
      { kind: "calc", valueKey: "depensesFrTotal", label: "Dépenses FR" },
      { kind: "editable", lineKey: "depenseFrSalaireDirigeant", valueKey: "depenseFrSalaireDirigeant", label: "Salaire dirigeant", indent: true },
      { kind: "editable", lineKey: "depenseFrSousTraitance", valueKey: "depenseFrSousTraitance", label: "Sous-traitance", indent: true },
      { kind: "editable", lineKey: "depenseFrManagementFees", valueKey: "depenseFrManagementFees", label: "Management fees", indent: true },
      { kind: "editable", lineKey: "impotsEtTaxes", valueKey: "impotsEtTaxes", label: "Impôts et taxes" },
      { kind: "editable", lineKey: "dotationsAmortissements", valueKey: "dotationsAmortissements", label: "Dotations aux amortissements" },
      { kind: "calc", valueKey: "chargesExternes", label: "Charges externes" },
      { kind: "rateDetail", valueKey: "tauxChargesExterne", label: "Taux de charges externe" },
    ],
  },
  { kind: "rate", valueKey: "tauxCoutsIndirects", label: "Taux coûts indirects" },
  { kind: "plain", valueKey: "ebitda", label: "EBITDA" },
  { kind: "rate", valueKey: "tauxEbitda", label: "Taux EBITDA" },
  { kind: "plain", valueKey: "ebit", label: "EBIT" },
  { kind: "rate", valueKey: "tauxEbit", label: "Taux EBIT" },
  {
    kind: "group",
    groupKey: "financier",
    totalKey: "resultatFinancier",
    label: "Résultat financier",
    detail: [
      { kind: "editable", lineKey: "chargesFinancieres", valueKey: "chargesFinancieres", label: "Charges financières" },
      { kind: "editable", lineKey: "produitsFinanciers", valueKey: "produitsFinanciers", label: "Produits financiers" },
      { kind: "editable", lineKey: "participationSalaries", valueKey: "participationSalaries", label: "Participation des salariés" },
      { kind: "calc", valueKey: "impotsSurSocietes", label: "Impôts sur sociétés (25%)" },
      { kind: "editable", lineKey: "regularisationExerciceAnterieur", valueKey: "regularisationExerciceAnterieur", label: "Régularisation exercice antérieur" },
    ],
  },
  { kind: "highlight", valueKey: "resultatNet", label: "Résultat net" },
  { kind: "rate", valueKey: "tauxResultatNet", label: "Taux résultat net" },
];
