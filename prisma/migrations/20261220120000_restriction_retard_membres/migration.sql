CREATE TYPE "RestrictionMembre" AS ENUM ('blocage', 'lecture', 'aucune');
ALTER TABLE "profil_chambre" ADD COLUMN "restrictionRetard" "RestrictionMembre" NOT NULL DEFAULT 'blocage';
