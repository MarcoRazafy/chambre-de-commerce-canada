import "server-only";
import { jourDans } from "@/lib/fuseau";
import { getFuseau } from "@/lib/fuseau-chambre";
import { prisma } from "@/lib/db";
import { nomFacture } from "@/lib/factures";
import { toISODate } from "@/lib/enums";
import type { Invoice } from "@/lib/types";

export async function getInvoices(memberId?: string): Promise<Invoice[]> {
  const rows = await prisma.invoice.findMany({
    where: memberId ? { memberId } : undefined,
    include: { member: { select: { nom: true } } },
    orderBy: { date: "desc" },
  });
  const fuseau = await getFuseau();
  return rows.map((f) => ({
    id: f.id,
    numero: f.numero,
    date: toISODate(f.date),
    objet: f.objet,
    montant: f.montant,
    devise: f.devise,
    statut: f.statut,
    membreId: f.memberId,
    membre: nomFacture(f),
    relanceeLe: f.relanceeLe ? jourDans(f.relanceeLe, fuseau) : null,
  }));
}

export async function getEncaisse(): Promise<Record<"MGA" | "CAD", number>> {
  const rows = await prisma.invoice.groupBy({
    by: ["devise"],
    where: { statut: "payee" },
    _sum: { montant: true },
  });
  const total = (d: "MGA" | "CAD") =>
    rows.find((r) => r.devise === d)?._sum.montant ?? 0;
  return { MGA: total("MGA"), CAD: total("CAD") };
}

const OBJET_COTISATION = {
  startsWith: "Cotisation",
  mode: "insensitive",
} as const;

export async function getDernierReglementCotisation(
  memberId: string,
): Promise<string | null> {
  const derniere = await prisma.invoice.findFirst({
    where: { memberId, statut: "payee", objet: OBJET_COTISATION },
    orderBy: { date: "desc" },
    select: { date: true },
  });
  return derniere ? toISODate(derniere.date) : null;
}
