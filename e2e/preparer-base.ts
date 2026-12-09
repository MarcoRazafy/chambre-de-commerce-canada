/**
 * Remet à zéro la base des tests de bout en bout puis y pose les comptes d'essai.
 * Lancé par e2e/global-setup.ts (npx tsx) ; refuse toute base qui n'est pas une base locale « e2e ».
 */
import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { hacher } from "../lib/mots-de-passe";
import { COMPTES, E2E_DATABASE_URL, ENTREPRISE_AUTRE, ENTREPRISE_MEMBRE, CHAMBRE_AUTRE, FACTURE_AUTRE, MOT_DE_PASSE } from "./comptes";

function verifierBase(brute: string) {
  const url = new URL(brute);
  const locale = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (!locale || !/e2e/.test(url.pathname)) {
    throw new Error(`Base refusée pour les tests de bout en bout : ${url.hostname}${url.pathname} (il faut une base locale dont le nom contient « e2e »).`);
  }
  if (process.env.DATABASE_URL && process.env.DATABASE_URL === brute) {
    throw new Error("La base des tests de bout en bout ne peut pas être celle du développement.");
  }
}

async function main() {
  verifierBase(E2E_DATABASE_URL);

  const pg = new Client({ connectionString: E2E_DATABASE_URL });
  await pg.connect();
  await pg.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
  await pg.end();

  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL },
    stdio: ["ignore", "ignore", "inherit"],
  });

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: E2E_DATABASE_URL }) });
  const motDePasse = hacher(MOT_DE_PASSE);
  const aujourdhui = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);

  await prisma.compteGM.create({ data: { nom: "Gérant Essai", email: COMPTES.gm, motDePasse } });

  // La Chambre « principale » vient des migrations ; une seconde Chambre sert à vérifier le cloisonnement
  await prisma.chambre.create({ data: { id: "autre", slug: "autre", nom: CHAMBRE_AUTRE } });

  await prisma.user.create({
    data: { chambreId: "principale", role: "admin", niveauEquipe: "administrateur", nom: "Équipe Essai", fonction: "", email: COMPTES.equipe, motDePasse },
  });
  const membre = await prisma.member.create({
    data: {
      chambreId: "principale",
      nom: ENTREPRISE_MEMBRE,
      secteur: "Services",
      ville: "Ville Essai",
      statut: "a_jour",
      adhesion: aujourdhui,
      activite: "Conseil",
      desc: "Entreprise des tests de bout en bout.",
    },
  });
  await prisma.user.create({
    data: { chambreId: "principale", role: "membre", nom: "Membre Essai", fonction: "Gérant", email: COMPTES.membre, motDePasse, memberId: membre.id, contactPrincipal: true },
  });
  await prisma.member.create({
    data: {
      chambreId: "autre",
      nom: ENTREPRISE_AUTRE,
      secteur: "Services",
      ville: "Ville Essai",
      statut: "a_jour",
      adhesion: aujourdhui,
      activite: "Conseil",
      desc: "Entreprise de la seconde Chambre.",
    },
  });
  await prisma.user.create({
    data: { chambreId: "autre", role: "admin", niveauEquipe: "administrateur", nom: "Équipe Autre", fonction: "", email: COMPTES.equipeAutre, motDePasse },
  });

  // Une facture d'abonnement à régler par la seconde Chambre : le GM en confirme le paiement
  await prisma.facturePlateforme.create({
    data: {
      chambreId: "autre",
      numero: FACTURE_AUTRE,
      date: aujourdhui,
      forfait: 100,
      utilisateurs: 1,
      parUtilisateur: 0,
      tauxTps: 0,
      tauxTvq: 0,
      sousTotal: 100,
      tps: 0,
      tvq: 0,
      total: 100,
    },
  });

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
