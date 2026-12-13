/*
  Warnings:

  - You are about to drop the column `tjm` on the `MonthlyContract` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "MonthlyContract" DROP COLUMN "tjm",
ADD COLUMN     "cjm" DOUBLE PRECISION NOT NULL DEFAULT 0;
