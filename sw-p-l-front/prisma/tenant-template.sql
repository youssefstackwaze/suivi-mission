-- CreateEnum
CREATE TYPE "CollaboratorType" AS ENUM ('CDI', 'PORTAGE', 'STT');

-- CreateEnum
CREATE TYPE "ChargeCategory" AS ENUM ('AUTRES_DEPENSES', 'SOUS_TRAITANCE', 'LOYERS', 'COMMUNICATION', 'HONORAIRES_RECRUTEMENT', 'VEHICULES', 'FORMATION', 'AUTRES_COUTS', 'IMPOTS_TAXES_OFII');

-- CreateEnum
CREATE TYPE "IndirectLineCode" AS ENUM ('SALAIRE_FIXE_STRUCTURE', 'SALAIRE_VARIABLE_STRUCTURE', 'CHARGES_SOCIALES_STRUCTURE', 'PROVISION_CONGES_RTT_STRUCTURE', 'CHARGES_SOC_CONGES_RTT_STRUCTURE', 'DEPENSE_FR_SALAIRE_DIRIGEANT', 'DEPENSE_FR_SOUS_TRAITANCE', 'DEPENSE_FR_MANAGEMENT_FEES', 'IMPOTS_ET_TAXES', 'DOTATIONS_AMORTISSEMENTS', 'CHARGES_FINANCIERES', 'PRODUITS_FINANCIERS', 'PARTICIPATION_SALARIES', 'REGULARISATION_EXERCICE_ANTERIEUR');

-- CreateEnum
CREATE TYPE "CollaboratorEventCategory" AS ENUM ('RH', 'SUIVI_MISSION');

-- CreateEnum
CREATE TYPE "TeamType" AS ENUM ('COMMERCIAL', 'RH');

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeaturePermission" (
    "id" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "featureKey" TEXT NOT NULL,
    "canAccess" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "FeaturePermission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "clerkUserId" TEXT,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "collaboratorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Collaborator" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Collaborator_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlyContract" (
    "id" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "collaboratorId" TEXT NOT NULL,
    "type" "CollaboratorType" NOT NULL,
    "salaireNet" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "chargeSociale" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "coutTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cjm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "provisionConges" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "provisionRtt" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "roc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlyContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MissionLine" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "client" TEXT NOT NULL,
    "tjm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "jours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "plafondAnnuel" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MissionLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "plafondAnnuel" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Charge" (
    "id" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "category" "ChargeCategory" NOT NULL,
    "label" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Charge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IndirectEntry" (
    "id" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "lineCode" "IndirectLineCode" NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IndirectEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PnlOverride" (
    "id" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "lineKey" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PnlOverride_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollaboratorEvent" (
    "id" TEXT NOT NULL,
    "collaboratorId" TEXT NOT NULL,
    "category" "CollaboratorEventCategory" NOT NULL,
    "type" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "note" TEXT NOT NULL,
    "documentUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollaboratorEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamActivityMetric" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "teamType" "TeamType" NOT NULL,
    "weekStart" TEXT NOT NULL,
    "metricKey" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamActivityMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountMonthlyReview" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "caGenerated" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "newContractSigned" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,

    CONSTRAINT "AccountMonthlyReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

-- CreateIndex
CREATE UNIQUE INDEX "FeaturePermission_roleId_featureKey_key" ON "FeaturePermission"("roleId", "featureKey");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_clerkUserId_key" ON "User"("clerkUserId");

-- CreateIndex
CREATE UNIQUE INDEX "User_collaboratorId_key" ON "User"("collaboratorId");

-- CreateIndex
CREATE INDEX "Collaborator_active_idx" ON "Collaborator"("active");

-- CreateIndex
CREATE INDEX "MonthlyContract_month_idx" ON "MonthlyContract"("month");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyContract_month_collaboratorId_type_key" ON "MonthlyContract"("month", "collaboratorId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "Client_name_key" ON "Client"("name");

-- CreateIndex
CREATE INDEX "Charge_month_idx" ON "Charge"("month");

-- CreateIndex
CREATE INDEX "Charge_month_category_idx" ON "Charge"("month", "category");

-- CreateIndex
CREATE INDEX "IndirectEntry_month_idx" ON "IndirectEntry"("month");

-- CreateIndex
CREATE UNIQUE INDEX "IndirectEntry_month_lineCode_key" ON "IndirectEntry"("month", "lineCode");

-- CreateIndex
CREATE INDEX "PnlOverride_month_idx" ON "PnlOverride"("month");

-- CreateIndex
CREATE UNIQUE INDEX "PnlOverride_month_lineKey_key" ON "PnlOverride"("month", "lineKey");

-- CreateIndex
CREATE INDEX "CollaboratorEvent_collaboratorId_category_idx" ON "CollaboratorEvent"("collaboratorId", "category");

-- CreateIndex
CREATE INDEX "TeamActivityMetric_teamType_weekStart_idx" ON "TeamActivityMetric"("teamType", "weekStart");

-- CreateIndex
CREATE UNIQUE INDEX "TeamActivityMetric_userId_weekStart_metricKey_key" ON "TeamActivityMetric"("userId", "weekStart", "metricKey");

-- CreateIndex
CREATE UNIQUE INDEX "AccountMonthlyReview_accountId_month_key" ON "AccountMonthlyReview"("accountId", "month");

-- AddForeignKey
ALTER TABLE "FeaturePermission" ADD CONSTRAINT "FeaturePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_collaboratorId_fkey" FOREIGN KEY ("collaboratorId") REFERENCES "Collaborator"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlyContract" ADD CONSTRAINT "MonthlyContract_collaboratorId_fkey" FOREIGN KEY ("collaboratorId") REFERENCES "Collaborator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissionLine" ADD CONSTRAINT "MissionLine_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "MonthlyContract"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollaboratorEvent" ADD CONSTRAINT "CollaboratorEvent_collaboratorId_fkey" FOREIGN KEY ("collaboratorId") REFERENCES "Collaborator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamActivityMetric" ADD CONSTRAINT "TeamActivityMetric_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountMonthlyReview" ADD CONSTRAINT "AccountMonthlyReview_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

