import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const ALL_FEATURES = ["dashboard", "ressources", "saisie", "pnl", "equipe_commercial", "equipe_rh", "parametres"];

async function main() {
  // --- Rôles & permissions ---------------------------------------------
  const manager = await prisma.role.upsert({ where: { name: "Manager" }, update: {}, create: { name: "Manager" } });
  const commercial = await prisma.role.upsert({ where: { name: "Commercial" }, update: {}, create: { name: "Commercial" } });
  const rh = await prisma.role.upsert({ where: { name: "RH & Recrutement" }, update: {}, create: { name: "RH & Recrutement" } });
  const consultant = await prisma.role.upsert({ where: { name: "Consultant" }, update: {}, create: { name: "Consultant" } });

  for (const f of ALL_FEATURES) {
    await prisma.featurePermission.upsert({ where: { roleId_featureKey: { roleId: manager.id, featureKey: f } }, update: { canAccess: true }, create: { roleId: manager.id, featureKey: f, canAccess: true } });
  }
  const commercialFeatures = ["dashboard", "ressources", "equipe_commercial"];
  const rhFeatures = ["dashboard", "ressources", "equipe_rh"];
  const consultantFeatures = ["ressources"];
  for (const f of ALL_FEATURES) {
    await prisma.featurePermission.upsert({ where: { roleId_featureKey: { roleId: commercial.id, featureKey: f } }, update: { canAccess: commercialFeatures.includes(f) }, create: { roleId: commercial.id, featureKey: f, canAccess: commercialFeatures.includes(f) } });
    await prisma.featurePermission.upsert({ where: { roleId_featureKey: { roleId: rh.id, featureKey: f } }, update: { canAccess: rhFeatures.includes(f) }, create: { roleId: rh.id, featureKey: f, canAccess: rhFeatures.includes(f) } });
    await prisma.featurePermission.upsert({ where: { roleId_featureKey: { roleId: consultant.id, featureKey: f } }, update: { canAccess: consultantFeatures.includes(f) }, create: { roleId: consultant.id, featureKey: f, canAccess: consultantFeatures.includes(f) } });
  }

  // --- Utilisateur admin (Manager) --------------------------------------
  const adminPassword = "changeme123";
  await prisma.user.upsert({
    where: { email: "admin@cabinet.fr" },
    update: {},
    create: { email: "admin@cabinet.fr", name: "Admin", passwordHash: await bcrypt.hash(adminPassword, 10), roleId: manager.id },
  });
  await prisma.user.upsert({
    where: { email: "marc@cabinet.fr" },
    update: {},
    create: { email: "marc@cabinet.fr", name: "Marc Lefèvre", passwordHash: await bcrypt.hash(adminPassword, 10), roleId: commercial.id },
  });

  // --- Collaborateurs + contrats + missions sur 3 mois ------------------
  const collabs = await Promise.all([
    prisma.collaborator.upsert({ where: { id: "seed-1" }, update: {}, create: { id: "seed-1", name: "Camille Durand" } }),
    prisma.collaborator.upsert({ where: { id: "seed-2" }, update: {}, create: { id: "seed-2", name: "Yanis Belkacem" } }),
    prisma.collaborator.upsert({ where: { id: "seed-3" }, update: {}, create: { id: "seed-3", name: "Sofia Martins" } }),
    prisma.collaborator.upsert({ where: { id: "seed-4" }, update: {}, create: { id: "seed-4", name: "Thomas Perrin" } }),
  ]);

  const months = ["2026-05", "2026-06", "2026-07"];
  for (const month of months) {
    // Camille : CDI + une petite mission de portage le même mois (2 contrats)
    const kCamilleCdi = await prisma.monthlyContract.upsert({
      where: { month_collaboratorId_type: { month, collaboratorId: collabs[0].id, type: "CDI" } },
      update: {},
      create: { month, collaboratorId: collabs[0].id, type: "CDI", salaireNet: 3200, chargeSociale: 1600, coutTotal: 4800, provisionConges: 320, provisionRtt: 96 },
    });
    await prisma.missionLine.deleteMany({ where: { contractId: kCamilleCdi.id } });
    await prisma.missionLine.createMany({
      data: [
        { contractId: kCamilleCdi.id, client: "Client A - Banque", tjm: 600, jours: 12, plafondAnnuel: 210 },
        { contractId: kCamilleCdi.id, client: "Client B - Retail", tjm: 550, jours: 5 },
      ],
    });

    const kYanis = await prisma.monthlyContract.upsert({
      where: { month_collaboratorId_type: { month, collaboratorId: collabs[1].id, type: "PORTAGE" } },
      update: {},
      create: { month, collaboratorId: collabs[1].id, type: "PORTAGE", salaireNet: 0, chargeSociale: 0, coutTotal: 0, provisionConges: 0, provisionRtt: 0 },
    });
    await prisma.missionLine.deleteMany({ where: { contractId: kYanis.id } });
    await prisma.missionLine.create({ data: { contractId: kYanis.id, client: "Client D - Assurance", tjm: 650, jours: 18, plafondAnnuel: 210 } });

    const kSofia = await prisma.monthlyContract.upsert({
      where: { month_collaboratorId_type: { month, collaboratorId: collabs[2].id, type: "STT" } },
      update: {},
      create: { month, collaboratorId: collabs[2].id, type: "STT", salaireNet: 5200, chargeSociale: 900, coutTotal: 6100, provisionConges: 520, provisionRtt: 156 },
    });
    await prisma.missionLine.deleteMany({ where: { contractId: kSofia.id } });
    await prisma.missionLine.create({ data: { contractId: kSofia.id, client: "Client E - Retail", tjm: 620, jours: 17, plafondAnnuel: 210 } });

    // Thomas : contrat payé mais sans mission ce mois (interco)
    await prisma.monthlyContract.upsert({
      where: { month_collaboratorId_type: { month, collaboratorId: collabs[3].id, type: "CDI" } },
      update: {},
      create: { month, collaboratorId: collabs[3].id, type: "CDI", salaireNet: 4100, chargeSociale: 2050, coutTotal: 6225, provisionConges: 410, provisionRtt: 123 },
    });

    await prisma.charge.createMany({
      data: [
        { month, category: "LOYERS", label: "Bureau Paris 9e", amount: 3200 },
        { month, category: "COMMUNICATION", label: "Site web + Ads", amount: 800 },
        { month, category: "SOUS_TRAITANCE", label: "Freelance design", amount: 1500 },
      ],
      skipDuplicates: true,
    });
    for (const [lineCode, amount] of [
      ["DEPENSE_FR_SALAIRE_DIRIGEANT", 6000],
      ["DOTATIONS_AMORTISSEMENTS", 400],
      ["IMPOTS_ET_TAXES", 350],
    ] as const) {
      await prisma.indirectEntry.upsert({ where: { month_lineCode: { month, lineCode } }, update: {}, create: { month, lineCode, amount } });
    }
  }

  // --- Dossier RH exemple (Camille) -------------------------------------
  await prisma.collaboratorEvent.createMany({
    data: [
      { collaboratorId: collabs[0].id, category: "RH", type: "DEMARRAGE", date: new Date("2024-01-15"), note: "Démarrage mission Client A" },
      { collaboratorId: collabs[0].id, category: "RH", type: "ENTRETIEN", date: new Date("2025-01-20"), note: "Entretien annuel — évaluation positive" },
      { collaboratorId: collabs[0].id, category: "SUIVI_MISSION", type: "SUIVI", date: new Date("2026-07-05"), note: "Point mensuel : bonne intégration, RAS." },
    ],
    skipDuplicates: true,
  });

  // --- Compte client exemple (Commercial) --------------------------------
  const marc = await prisma.user.findUnique({ where: { email: "marc@cabinet.fr" } });
  if (marc) {
    const sopra = await prisma.account.create({ data: { name: "Sopra", ownerId: marc.id } }).catch(() => null);
    if (sopra) {
      await prisma.accountMonthlyReview.upsert({
        where: { accountId_month: { accountId: sopra.id, month: "2026-07" } },
        update: {},
        create: { accountId: sopra.id, month: "2026-07", caGenerated: 0, newContractSigned: false, note: "Aucun contact depuis 6 semaines — à relancer" },
      });
    }
  }

  await prisma.setting.upsert({ where: { key: "JOURS_OUVRES_ANNUEL" }, update: {}, create: { key: "JOURS_OUVRES_ANNUEL", value: "218" } });

  console.log("Seed terminé ✅");
  console.log("Connexion : admin@cabinet.fr / changeme123 (Manager) ou marc@cabinet.fr / changeme123 (Commercial)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
