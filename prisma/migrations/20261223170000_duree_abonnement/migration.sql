-- Abonnement payé d'avance pour un an ou pour 3 mois ; les Chambres déjà abonnées passent à 3 mois tant qu'elles n'ont pas choisi
ALTER TABLE "chambres" ADD COLUMN "dureeAbonnement" INTEGER NOT NULL DEFAULT 12;
UPDATE "chambres" SET "dureeAbonnement" = 3;

-- Mois couverts par une facture ; les factures existantes sont mensuelles
ALTER TABLE "factures_plateforme" ADD COLUMN "mois" INTEGER NOT NULL DEFAULT 1;
