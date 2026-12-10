import "server-only";

import { prisma } from "@/lib/db";
import { aujourdhuiISO } from "@/lib/format";
import { configDeLaChambre } from "@/lib/offre-chambre";
import { dateFactureDue, dateFactureDuMois, facturePlateforme, numeroFacturePlateforme, numeroFactureRefaite, offreGratuite, prochaineDateFacture } from "@/lib/plateforme";
import { getAdministrateurs } from "@/lib/queries-admin";

async function creerFacture(date: string, suivie: boolean, mois: number, numero = numeroFacturePlateforme(date)) {
  const { config: c, offerts } = await configDeLaChambre();
  const n = (await getAdministrateurs()).length;
  const f = facturePlateforme(n, c, offerts, mois);
  await prisma.facturePlateforme.createMany({
    data: [{
      numero, date: new Date(`${date}T00:00:00Z`), mois, forfait: f.forfait, utilisateurs: n, parUtilisateur: c.parUtilisateur,
      tauxTps: c.tps, tauxTvq: c.tvq, sousTotal: f.sousTotal, tps: f.tps, tvq: f.tvq, total: f.total, suivie,
    }],
    skipDuplicates: true,
  });
}

/** Dernière facture émise, annulées comprises : sa période compte pour la suite */
async function derniereFacture() {
  const f = await prisma.facturePlateforme.findFirst({ orderBy: [{ date: "desc" }, { numero: "desc" }], select: { date: true, mois: true } });
  return f ? { date: f.date.toISOString().slice(0, 10), mois: f.mois } : null;
}

export async function prochaineEcheance(aujourdhui = aujourdhuiISO()): Promise<string> {
  const { config: c, duree } = await configDeLaChambre();
  return prochaineDateFacture(await derniereFacture(), aujourdhui, c.jourFacturation, duree);
}

/** Émet la facture de la période qui commence, pour la durée choisie par la Chambre */
export async function assurerFactureEchue(aujourdhui = aujourdhuiISO()): Promise<void> {
  const { config: c, offre, duree } = await configDeLaChambre();
  if (offre && offreGratuite(offre)) return;
  const date = dateFactureDue(await derniereFacture(), aujourdhui, c.jourFacturation, duree);
  if (!date) return;
  if (await prisma.facturePlateforme.findFirst({ where: { numero: numeroFacturePlateforme(date) }, select: { id: true } })) return;
  await creerFacture(date, true, duree);
}

export async function factureDeDemarrage(aujourdhui = aujourdhuiISO()) {
  const { config: c, duree } = await configDeLaChambre();
  const date = dateFactureDuMois(aujourdhui, c.jourFacturation) ?? `${aujourdhui.slice(0, 8)}${String(c.jourFacturation).padStart(2, "0")}`;
  const numero = numeroFacturePlateforme(date);
  if (!(await prisma.facturePlateforme.findFirst({ where: { numero }, select: { id: true } }))) await creerFacture(date, false, duree);
  return prisma.facturePlateforme.findFirst({ where: { numero } });
}

/** Remplace une facture annulée : même date et même période, numéro suivant, offre et équipe d'aujourd'hui (null si l'offre est gratuite) */
export async function refaireFacture(annulee: { numero: string; date: Date; suivie: boolean; mois: number }): Promise<string | null> {
  const { offre } = await configDeLaChambre();
  if (offre && offreGratuite(offre)) return null;
  const base = annulee.numero.slice(0, "PLT-2026-12".length);
  const existants = await prisma.facturePlateforme.findMany({ where: { numero: { startsWith: base } }, select: { numero: true } });
  const numero = numeroFactureRefaite(base, existants.map((f) => f.numero));
  await creerFacture(annulee.date.toISOString().slice(0, 10), annulee.suivie, annulee.mois, numero);
  return numero;
}

export function getFacturesPlateforme() {
  return prisma.facturePlateforme.findMany({ orderBy: [{ date: "desc" }, { numero: "desc" }], include: { avoirs: { orderBy: { createdAt: "asc" } } } });
}

export function getFacturePlateforme(numero: string) {
  return prisma.facturePlateforme.findFirst({ where: { numero } });
}

export function getAvoirPlateforme(numero: string) {
  return prisma.avoirPlateforme.findFirst({ where: { numero }, include: { facture: true } });
}
