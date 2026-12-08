import "server-only";

import { redirect } from "next/navigation";
import { sessionGMCourante } from "@/lib/auth-gm";
import { prismaSysteme as db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";

export async function compteGM() {
  const s = await sessionGMCourante();
  if (!s) return null;
  const c = await db.compteGM.findUnique({ where: { id: s.id }, select: { id: true, nom: true, email: true, motDePasseModifieLe: true } });
  if (!c || (c.motDePasseModifieLe && s.emiseLe + 1000 < c.motDePasseModifieLe.getTime())) return null;
  return { id: c.id, nom: c.nom, email: c.email };
}

export async function exigerGM() {
  const c = await compteGM();
  if (!c) redirect("/gm/connexion");
  return c;
}

export type StatutAffiche = "active" | "en_retard" | "suspendue";
export const STATUTS: Record<StatutAffiche, { libelle: string; ton: "ok" | "warn" | "bad" }> = {
  active: { libelle: "Active", ton: "ok" },
  en_retard: { libelle: "En retard", ton: "warn" },
  suspendue: { libelle: "Suspendue", ton: "bad" },
};

const MEMBRES: Prisma.MemberWhereInput = { statut: { notIn: ["candidature", "refusee"] } };
const limiteRetard = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

export async function listeChambres() {
  const [chambres, payees, retards, impayees] = await Promise.all([
    db.chambre.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true, nom: true, slug: true, domaine: true, statut: true, createdAt: true,
        offre: { select: { id: true, nom: true } },
        profil: { select: { logo: true, logoFond: true } },
        _count: { select: { membres: { where: MEMBRES }, utilisateurs: { where: { role: "admin" } } } },
      },
    }),
    db.facturePlateforme.groupBy({ by: ["chambreId"], _max: { payeeLe: true } }),
    db.facturePlateforme.groupBy({ by: ["chambreId"], where: { payeeLe: null, annuleeLe: null, date: { lt: limiteRetard() } }, _count: { _all: true } }),
    db.facturePlateforme.findMany({ where: { payeeLe: null, annuleeLe: null }, orderBy: { date: "asc" }, select: { id: true, numero: true, total: true, chambreId: true } }),
  ]);
  const dernier = new Map(payees.map((p) => [p.chambreId, p._max.payeeLe]));
  const enRetard = new Set(retards.map((r) => r.chambreId));
  return chambres.map((c) => ({
    id: c.id, nom: c.nom, slug: c.slug, domaine: c.domaine, creeLe: c.createdAt, offre: c.offre,
    logo: c.profil?.logo ?? null,
    logoFond: c.profil?.logoFond ?? null,
    statut: (c.statut === "suspendue" ? "suspendue" : enRetard.has(c.id) ? "en_retard" : "active") as StatutAffiche,
    membres: c._count.membres,
    equipe: c._count.utilisateurs,
    dernierPaiement: dernier.get(c.id) ?? null,
    impayees: impayees.filter((f) => f.chambreId === c.id).map(({ id, numero, total }) => ({ id, numero, total })),
  }));
}

export async function ficheChambre(id: string) {
  const c = await db.chambre.findUnique({ where: { id }, include: { offre: true, profil: { select: { logo: true } } } });
  if (!c) return null;
  const [equipe, factures, membres, evenements, journal, journalTotal, retard] = await Promise.all([
    db.user.findMany({
      where: { chambreId: id, role: "admin" },
      orderBy: { createdAt: "asc" },
      select: { id: true, nom: true, email: true, niveauEquipe: true, createdAt: true },
    }),
    db.facturePlateforme.findMany({ where: { chambreId: id }, orderBy: [{ date: "desc" }, { numero: "desc" }], take: 24, include: { avoirs: { orderBy: { createdAt: "asc" } } } }),
    db.member.count({ where: { chambreId: id, ...MEMBRES } }),
    db.event.count({ where: { chambreId: id } }),
    db.auditLog.findMany({ where: { chambreId: id, entite: "Chambre" }, orderBy: { createdAt: "desc" }, take: 20 }),
    db.auditLog.count({ where: { chambreId: id, entite: "Chambre" } }),
    db.facturePlateforme.count({ where: { chambreId: id, payeeLe: null, annuleeLe: null, date: { lt: limiteRetard() } } }),
  ]);
  const statut: StatutAffiche = c.statut === "suspendue" ? "suspendue" : retard ? "en_retard" : "active";
  return { chambre: c, statut, equipe, factures, membres, evenements, journal, journalTotal };
}

export const HISTORIQUE_PAR_PAGE = 50;

const profilDe = (chambreId: string) => db.profilChambre.findFirst({ where: { chambreId } });

export async function factureGM(chambreId: string, numero: string) {
  const [f, profil] = await Promise.all([db.facturePlateforme.findFirst({ where: { chambreId, numero } }), profilDe(chambreId)]);
  return f ? { f, profil } : null;
}

export async function avoirGM(chambreId: string, numero: string) {
  const [a, profil] = await Promise.all([db.avoirPlateforme.findFirst({ where: { chambreId, numero }, include: { facture: true } }), profilDe(chambreId)]);
  return a ? { a, profil } : null;
}

export async function historiqueChambre(id: string, page = 1) {
  const where = { chambreId: id, entite: "Chambre" };
  const [chambre, total, entrees] = await Promise.all([
    db.chambre.findUnique({ where: { id }, select: { id: true, nom: true, profil: { select: { logo: true } } } }),
    db.auditLog.count({ where }),
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * HISTORIQUE_PAR_PAGE, take: HISTORIQUE_PAR_PAGE }),
  ]);
  if (!chambre) return null;
  return { chambre, total, entrees, pages: Math.max(1, Math.ceil(total / HISTORIQUE_PAR_PAGE)) };
}

export function offresPlateforme() {
  return db.offre.findMany({ orderBy: [{ ordre: "asc" }, { id: "asc" }], include: { _count: { select: { chambres: true } } } });
}

export function reglagesPlateforme() {
  return db.reglagesPlateforme.upsert({ where: { id: "plateforme" }, create: { id: "plateforme" }, update: {} });
}

const MOIS = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });

export async function tableauDeBordGM(maintenant = new Date()) {
  const debutMois = (decalage: number) => new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() - decalage, 1));
  const il_y_a_30_jours = new Date(maintenant.getTime() - 30 * 86_400_000);
  const [chambres, payees, derniersPaiements] = await Promise.all([
    listeChambres(),
    db.facturePlateforme.findMany({ where: { payeeLe: { gte: debutMois(5) } }, select: { total: true, payeeLe: true } }),
    db.facturePlateforme.findMany({
      where: { payeeLe: { not: null } },
      orderBy: { payeeLe: "desc" },
      take: 6,
      select: { id: true, numero: true, total: true, payeeLe: true, chambre: { select: { id: true, nom: true, profil: { select: { logo: true } } } } },
    }),
  ]);
  const revenus = Array.from({ length: 6 }, (_, i) => {
    const debut = debutMois(5 - i);
    const fin = debutMois(4 - i);
    const total = payees.filter((f) => f.payeeLe && f.payeeLe >= debut && f.payeeLe < fin).reduce((s, f) => s + f.total, 0);
    return { mois: MOIS.format(debut), total: Math.round(total * 100) / 100 };
  });
  return {
    total: chambres.length,
    actives: chambres.filter((c) => c.statut !== "suspendue").length,
    enRetard: chambres.filter((c) => c.statut === "en_retard"),
    nouvelles: chambres.filter((c) => c.creeLe >= il_y_a_30_jours).sort((a, b) => b.creeLe.getTime() - a.creeLe.getTime()),
    revenus,
    revenusDuMois: revenus[5].total,
    derniersPaiements,
  };
}
