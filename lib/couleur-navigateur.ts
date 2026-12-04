import type { Viewport } from "next";
import { chambreCouranteOuRien } from "@/lib/chambre-courante";
import { couleur } from "@/lib/couleurs";
import { prismaSysteme } from "@/lib/db";

const BARRE_NAVIGATEUR_DEFAUT = "#0f1d2c";

/** Barre du navigateur sur mobile : couleur de la barre du haut de la Chambre */
export async function viewportChambre(): Promise<Viewport> {
  let id: string | null = null;
  try {
    id = await chambreCouranteOuRien();
  } catch {
    id = null;
  }
  const p = id
    ? await prismaSysteme.profilChambre.findUnique({ where: { chambreId: id }, select: { couleurHaut: true } })
    : null;
  return { themeColor: couleur(p?.couleurHaut) ?? BARRE_NAVIGATEUR_DEFAUT };
}
