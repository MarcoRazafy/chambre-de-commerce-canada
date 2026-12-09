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
