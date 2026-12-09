import "server-only";
import { HORS_ANNUAIRE } from "@/lib/membership";
import { PROVISOIRE } from "@/lib/accueil";
import { prisma } from "@/lib/db";
import { jourBase } from "@/lib/format";

export interface StatsPubliques {
  membres: number;
  secteurs: number;
  villes: number;
  evenementsAVenir: number;
}

export async function getStatsPubliques(): Promise<StatsPubliques> {
  const [membres, groupes, evenements] = await Promise.all([
    prisma.member.count({ where: { statut: { notIn: HORS_ANNUAIRE } } }),
    prisma.member.findMany({
      where: { statut: { notIn: HORS_ANNUAIRE } },
      select: { secteur: true, ville: true },
    }),
    prisma.event.count({ where: { date: { gte: jourBase() }, public: true } }),
  ]);

  return {
    membres,
    secteurs: new Set(
      groupes.map((g) => g.secteur).filter((s) => s !== PROVISOIRE.secteur),
    ).size,
    villes: new Set(groupes.map((g) => g.ville)).size,
    evenementsAVenir: evenements,
  };
}
