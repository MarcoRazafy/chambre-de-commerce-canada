import "server-only";

import { prisma } from "@/lib/db";
import { aujourdhuiISO } from "@/lib/format";
import { configDeLaChambre } from "@/lib/offre-chambre";
import { dateFactureDuMois, facturePlateforme, numeroFacturePlateforme, numeroFactureRefaite, offreGratuite } from "@/lib/plateforme";
import { getAdministrateurs } from "@/lib/queries-admin";

async function creerFacture(date: string, suivie: boolean, numero = numeroFacturePlateforme(date)) {
  const { config: c, offerts } = await configDeLaChambre();
  const n = (await getAdministrateurs()).length;
  const f = facturePlateforme(n, c, offerts);
  await prisma.facturePlateforme.createMany({
    data: [{
      numero, date: new Date(`${date}T00:00:00Z`), forfait: f.forfait, utilisateurs: n, parUtilisateur: c.parUtilisateur,
      tauxTps: c.tps, tauxTvq: c.tvq, sousTotal: f.sousTotal, tps: f.tps, tvq: f.tvq, total: f.total, suivie,
    }],
    skipDuplicates: true,
  });
}

export async function assurerFactureDuMois(aujourdhui = aujourdhuiISO()): Promise<void> {
  const { config: c, offre } = await configDeLaChambre();
  if (offre && offreGratuite(offre)) return;
  const date = dateFactureDuMois(aujourdhui, c.jourFacturation);
  if (!date) return;
  if (await prisma.facturePlateforme.findFirst({ where: { numero: numeroFacturePlateforme(date) }, select: { id: true } })) return;
  await creerFacture(date, true);
}

export async function factureDeDemarrage(aujourdhui = aujourdhuiISO()) {
  const { config: c } = await configDeLaChambre();
  const date = dateFactureDuMois(aujourdhui, c.jourFacturation) ?? `${aujourdhui.slice(0, 8)}${String(c.jourFacturation).padStart(2, "0")}`;
  const numero = numeroFacturePlateforme(date);
  if (!(await prisma.facturePlateforme.findFirst({ where: { numero }, select: { id: true } }))) await creerFacture(date, false);
  return prisma.facturePlateforme.findFirst({ where: { numero } });
}

/** Remplace une facture annulée : même date, numéro suivant, offre et équipe d'aujourd'hui (null si l'offre est gratuite) */
export async function refaireFacture(annulee: { numero: string; date: Date; suivie: boolean }): Promise<string | null> {
  const { offre } = await configDeLaChambre();
  if (offre && offreGratuite(offre)) return null;
  const base = annulee.numero.slice(0, "PLT-2026-12".length);
  const existants = await prisma.facturePlateforme.findMany({ where: { numero: { startsWith: base } }, select: { numero: true } });
  const numero = numeroFactureRefaite(base, existants.map((f) => f.numero));
  await creerFacture(annulee.date.toISOString().slice(0, 10), annulee.suivie, numero);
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
