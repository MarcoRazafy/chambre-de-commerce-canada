-- Factures de la plateforme : annulation et avoirs (notes de crédit)
-- AlterTable
ALTER TABLE "factures_plateforme" ADD COLUMN     "annuleeLe" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "avoirs_plateforme" (
    "id" TEXT NOT NULL,
    "chambreId" TEXT NOT NULL DEFAULT 'principale',
    "factureId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "motif" TEXT NOT NULL,
    "sousTotal" DOUBLE PRECISION NOT NULL,
    "tps" DOUBLE PRECISION NOT NULL,
    "tvq" DOUBLE PRECISION NOT NULL,
    "total" DOUBLE PRECISION NOT NULL,
    "acteur" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "avoirs_plateforme_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "avoirs_plateforme_chambreId_idx" ON "avoirs_plateforme"("chambreId");

-- CreateIndex
CREATE INDEX "avoirs_plateforme_factureId_idx" ON "avoirs_plateforme"("factureId");

-- CreateIndex
CREATE UNIQUE INDEX "avoirs_plateforme_chambreId_numero_key" ON "avoirs_plateforme"("chambreId", "numero");

-- AddForeignKey
ALTER TABLE "avoirs_plateforme" ADD CONSTRAINT "avoirs_plateforme_chambreId_fkey" FOREIGN KEY ("chambreId") REFERENCES "chambres"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avoirs_plateforme" ADD CONSTRAINT "avoirs_plateforme_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "factures_plateforme"("id") ON DELETE CASCADE ON UPDATE CASCADE;

