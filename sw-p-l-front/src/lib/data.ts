import { tenantDb } from "./tenant";
import { aggregatePnl, computeMonthlyPnl, contractCa, type MonthlyRawData, type PnlResult } from "./pnl-engine";
import { DEFAULT_TAUX_IS, DEFAULT_JOURS_OUVRES_ANNUEL } from "./constants";

export async function getSetting(key: string, fallback: string): Promise<string> {
  const prisma = await tenantDb();
  const s = await prisma.setting.findUnique({ where: { key } });
  return s?.value ?? fallback;
}
export async function setSetting(key: string, value: string) {
  const prisma = await tenantDb();
  await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}
export async function getTauxIs(): Promise<number> {
  const prisma = await tenantDb();
  return parseFloat(await getSetting("TAUX_IS", String(DEFAULT_TAUX_IS)));
}
export async function getJoursOuvresAnnuel(): Promise<number> {
  const prisma = await tenantDb();
  return parseFloat(await getSetting("JOURS_OUVRES_ANNUEL", String(DEFAULT_JOURS_OUVRES_ANNUEL)));
}

export async function getAllCollaborators() {
  const prisma = await tenantDb();
  // Le nombre de contrats conditionne la suppression : on ne propose le bouton
  // que lorsqu'il n'y a aucun historique à détruire.
  return prisma.collaborator.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { contracts: true } } },
  });
}
export async function getCollaboratorById(id: string) {
  const prisma = await tenantDb();
  return prisma.collaborator.findUnique({ where: { id } });
}

// Tous les contrats + missions d'un mois, tous collaborateurs confondus.
export async function getMonthlyContracts(month: string) {
  return getContractsForMonths([month]);
}

// Même chose sur une période de plusieurs mois (vue annuelle).
export async function getContractsForMonths(months: string[]) {
  const prisma = await tenantDb();
  if (months.length === 0) return [];
  return prisma.monthlyContract.findMany({
    where: { month: { in: months } },
    include: { missions: true, collaborator: true },
  });
}

async function getOverridesMap(month: string): Promise<Record<string, number>> {
  const prisma = await tenantDb();
  const rows = await prisma.pnlOverride.findMany({ where: { month } });
  return Object.fromEntries(rows.map((r) => [r.lineKey, r.value]));
}

async function getCumulProvisionsAvant(month: string): Promise<{ conges: number; rtt: number }> {
  const prisma = await tenantDb();
  const rows = await prisma.monthlyContract.findMany({
    where: { month: { lt: month } },
    select: { provisionConges: true, provisionRtt: true },
  });
  return rows.reduce((acc, r) => ({ conges: acc.conges + r.provisionConges, rtt: acc.rtt + r.provisionRtt }), { conges: 0, rtt: 0 });
}

export async function getPnlForMonth(month: string): Promise<PnlResult> {
  const prisma = await tenantDb();
  const [contracts, charges, indirect, overrides, cumulAvant, tauxIs] = await Promise.all([
    getMonthlyContracts(month),
    prisma.charge.findMany({ where: { month } }),
    prisma.indirectEntry.findMany({ where: { month } }),
    getOverridesMap(month),
    getCumulProvisionsAvant(month),
    getTauxIs(),
  ]);

  const raw: MonthlyRawData = {
    month,
    contracts: contracts.map((c) => ({
      type: c.type,
      salaireNet: c.salaireNet,
      chargeSociale: c.chargeSociale,
      coutTotal: c.coutTotal,
      provisionConges: c.provisionConges,
      provisionRtt: c.provisionRtt,
      missions: c.missions.map((m) => ({ tjm: m.tjm, jours: m.jours })),
    })),
    charges: charges.map((c) => ({ category: c.category, amount: c.amount })),
    indirect: indirect.map((i) => ({ lineCode: i.lineCode, amount: i.amount })),
  };

  return computeMonthlyPnl(raw, cumulAvant.conges, cumulAvant.rtt, overrides, tauxIs);
}

export async function getPnlSeries(months: string[]): Promise<PnlResult[]> {
  const prisma = await tenantDb();
  const results: PnlResult[] = [];
  for (const month of months) results.push(await getPnlForMonth(month));
  return results;
}

// P&L d'une période : un seul mois passe par le calcul direct, plusieurs mois
// sont calculés puis agrégés (cf. aggregatePnl pour le traitement des taux et
// des cumuls, qui ne s'additionnent pas comme les montants).
export async function getPnlForPeriod(months: string[]): Promise<{ pnl: PnlResult; series: PnlResult[] }> {
  const prisma = await tenantDb();
  const series = await getPnlSeries(months);
  const anchor = months[months.length - 1] ?? "";
  return { pnl: series.length === 1 ? series[0] : aggregatePnl(series, anchor), series };
}

export async function getEarliestMonth(): Promise<string | null> {
  const prisma = await tenantDb();
  const first = await prisma.monthlyContract.findFirst({ orderBy: { month: "asc" }, select: { month: true } });
  return first?.month ?? null;
}

// Meilleur / pire mois d'une série, sur l'EBITDA
export function findBestWorstMonth(series: PnlResult[]): { best: PnlResult | null; worst: PnlResult | null } {
  if (series.length === 0) return { best: null, worst: null };
  let best = series[0], worst = series[0];
  for (const p of series) {
    if (p.ebitda > best.ebitda) best = p;
    if (p.ebitda < worst.ebitda) worst = p;
  }
  return { best, worst };
}

// Production agrégée par collaborateur pour un mois (utilisé par Ressources
// et le Dashboard) : CA/coût/marge sommés sur tous les contrats du collabo.
export interface CollaboratorMonthSummary {
  collaboratorId: string;
  name: string;
  ca: number;
  cout: number;
  marge: number;
  hasMission: boolean;
  contracts: { type: string; missions: { client: string; tjm: number; jours: number; plafondAnnuel: number | null }[] }[];
}
export async function getCollaboratorMonthSummaries(month: string): Promise<CollaboratorMonthSummary[]> {
  const prisma = await tenantDb();
  return getCollaboratorSummaries([month]);
}

// Version période : les contrats de tous les mois demandés sont additionnés
// par collaborateur. En vue annuelle, `contracts` contient donc les contrats de
// chaque mois de la période.
export async function getCollaboratorSummaries(months: string[]): Promise<CollaboratorMonthSummary[]> {
  const prisma = await tenantDb();
  const collabs = await prisma.collaborator.findMany({
    where: { active: true },
    include: { contracts: { where: { month: { in: months } }, include: { missions: true } } },
    orderBy: { name: "asc" },
  });
  return collabs.map((c) => {
    const ca = sum(c.contracts.flatMap((k) => k.missions.map((m) => m.tjm * m.jours)));
    const cout = sum(c.contracts.map((k) => k.coutTotal));
    const hasMission = c.contracts.some((k) => k.missions.length > 0);
    return {
      collaboratorId: c.id,
      name: c.name,
      ca,
      cout,
      marge: ca - cout,
      hasMission,
      contracts: c.contracts.map((k) => ({
        type: k.type,
        missions: k.missions.map((m) => ({ client: m.client, tjm: m.tjm, jours: m.jours, plafondAnnuel: m.plafondAnnuel })),
      })),
    };
  });
}
function sum(nums: number[]): number {
  return nums.reduce((a, b) => a + b, 0);
}

// Cumul annuel des jours facturés par mission (même client) pour un
// collaborateur, jusqu'au mois donné inclus — sert au suivi interco.
export async function getAnnualDaysConsumption(collaboratorId: string, month: string) {
  const prisma = await tenantDb();
  const year = month.slice(0, 4);
  const contracts = await prisma.monthlyContract.findMany({
    where: { collaboratorId, month: { startsWith: year, lte: month } },
    include: { missions: true },
  });
  const byClient: Record<string, { jours: number; plafondAnnuel: number | null }> = {};
  for (const c of contracts) {
    for (const m of c.missions) {
      const entry = byClient[m.client] || { jours: 0, plafondAnnuel: m.plafondAnnuel };
      entry.jours += m.jours;
      if (m.plafondAnnuel) entry.plafondAnnuel = m.plafondAnnuel;
      byClient[m.client] = entry;
    }
  }

  // Plafond déclaré dans Paramètres → Clients : il sert de valeur par défaut
  // pour les clients dont aucune ligne de mission ne porte de plafond. Un
  // plafond saisi sur la mission reste prioritaire — il est plus spécifique.
  const names = Object.keys(byClient);
  if (names.length > 0) {
    const declared = await prisma.client.findMany({
      where: { name: { in: names } },
      select: { name: true, plafondAnnuel: true },
    });
    for (const d of declared) {
      const entry = byClient[d.name];
      if (entry && entry.plafondAnnuel == null) entry.plafondAnnuel = d.plafondAnnuel;
    }
  }

  return byClient;
}

// Historique complet d'un collaborateur, mois par mois (CA/coût agrégés)
export async function getCollaboratorHistory(collaboratorId: string) {
  const prisma = await tenantDb();
  const contracts = await prisma.monthlyContract.findMany({
    where: { collaboratorId },
    include: { missions: true },
    orderBy: { month: "asc" },
  });
  const byMonth = new Map<string, { ca: number; cout: number }>();
  for (const c of contracts) {
    const entry = byMonth.get(c.month) || { ca: 0, cout: 0 };
    entry.ca += sum(c.missions.map((m) => m.tjm * m.jours));
    entry.cout += c.coutTotal;
    byMonth.set(c.month, entry);
  }
  return Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, ...v }));
}

export async function getCompanyCaByMonth(months: string[]): Promise<Record<string, number>> {
  const prisma = await tenantDb();
  if (months.length === 0) return {};
  const contracts = await prisma.monthlyContract.findMany({
    where: { month: { in: months } },
    include: { missions: true },
  });
  const byMonth: Record<string, number> = {};
  for (const c of contracts) {
    byMonth[c.month] = (byMonth[c.month] || 0) + sum(c.missions.map((m) => m.tjm * m.jours));
  }
  return byMonth;
}

// Pivot Ressources : agrégation par type de contrat, ou par client.
//
// `n` compte des collaborateurs distincts, pas des lignes : sur une période de
// douze mois, compter les contrats ferait apparaître un même collaborateur
// douze fois et rendrait la colonne illisible.
export async function getPivotByType(months: string[]) {
  const contracts = await getContractsForMonths(months);
  const groups: Record<string, { ca: number; cout: number; people: Set<string> }> = {};
  for (const c of contracts) {
    const g = groups[c.type] || { ca: 0, cout: 0, people: new Set<string>() };
    g.ca += contractCa({ type: c.type as any, missions: c.missions, salaireNet: 0, chargeSociale: 0, coutTotal: 0, provisionConges: 0, provisionRtt: 0 });
    g.cout += c.coutTotal;
    g.people.add(c.collaboratorId);
    groups[c.type] = g;
  }
  return Object.entries(groups).map(([type, g]) => ({
    label: type,
    ca: g.ca,
    cout: g.cout,
    n: g.people.size,
    marge: g.ca - g.cout,
  }));
}

export async function getPivotByClient(months: string[]) {
  const contracts = await getContractsForMonths(months);
  const groups: Record<string, { ca: number; people: Set<string> }> = {};
  for (const c of contracts) {
    for (const m of c.missions) {
      const g = groups[m.client] || { ca: 0, people: new Set<string>() };
      g.ca += m.tjm * m.jours;
      g.people.add(c.collaboratorId);
      groups[m.client] = g;
    }
  }
  return Object.entries(groups).map(([client, g]) => ({ label: client, ca: g.ca, n: g.people.size }));
}

// Ressources sans mission sur la période (candidats "interco") : contrat
// présent, coût payé, mais aucune ligne de mission facturée.
//
// Le regroupement se fait par collaborateur : sur une période, une même
// personne peut être en interco plusieurs mois, et sur un seul mois elle peut
// avoir deux contrats sans mission. Dans les deux cas elle ne doit compter que
// pour une ressource, avec son coût d'interco cumulé.
export async function getInterco(months: string[]) {
  const contracts = await getContractsForMonths(months);
  const byCollaborator = new Map<string, { collaboratorId: string; name: string; cout: number; mois: Set<string> }>();

  for (const c of contracts) {
    if (c.missions.length > 0) continue;
    const entry = byCollaborator.get(c.collaboratorId) ?? {
      collaboratorId: c.collaboratorId,
      name: c.collaborator.name,
      cout: 0,
      mois: new Set<string>(),
    };
    entry.cout += c.coutTotal;
    entry.mois.add(c.month);
    byCollaborator.set(c.collaboratorId, entry);
  }

  return Array.from(byCollaborator.values())
    .map((e) => ({ collaboratorId: e.collaboratorId, name: e.name, cout: e.cout, mois: e.mois.size }))
    .sort((a, b) => b.cout - a.cout);
}
