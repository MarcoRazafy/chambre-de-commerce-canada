ALTER TABLE "coordonnees_paiement" ADD COLUMN "paypalClientId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "coordonnees_paiement" ADD COLUMN "paypalSecret" TEXT NOT NULL DEFAULT '';
ALTER TABLE "coordonnees_paiement" ADD COLUMN "paypalEnv" TEXT NOT NULL DEFAULT 'live';
