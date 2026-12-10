import "server-only";

import { prisma, reglagesRetard } from "@/lib/db";
import { etatRetard } from "@/lib/retards";

export async function etatPaiementChambre() {
  const [factures, r] = await Promise.all([
    prisma.facturePlateforme.findMany({
      where: { payeeLe: null, annuleeLe: null, suivie: true },
      orderBy: { date: "asc" },
      select: { numero: true, date: true, mois: true, payeeLe: true, suivie: true },
    }),
    reglagesRetard(),
  ]);
  return { ...etatRetard(factures, r), numero: factures[0]?.numero ?? null, date: factures[0]?.date ?? null, mois: factures[0]?.mois ?? 1 };
}
export type EtatPaiement = Awaited<ReturnType<typeof etatPaiementChambre>>;
