import type { Viewport } from "next";
import { chambreCouranteOuRien, chambreDuSlug } from "@/lib/chambre-courante";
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

/** Pages publiques d'une Chambre : couleur de leur barre du haut */
export async function viewportPagePublique(slug: string): Promise<Viewport> {
  try {
    const s = slug.trim().toLowerCase();
    const chambreId = /^[a-z0-9-]{1,63}$/.test(s) ? await chambreDuSlug(s) : null;
    if (!chambreId) return { themeColor: BARRE_NAVIGATEUR_DEFAUT };
    const p = await prismaSysteme.profilChambre.findUnique({ where: { chambreId }, select: { couleurHaut: true, couleurEvenementHaut: true } });
    return { themeColor: couleur(p?.couleurEvenementHaut) ?? couleur(p?.couleurHaut) ?? BARRE_NAVIGATEUR_DEFAUT };
  } catch {
    return { themeColor: BARRE_NAVIGATEUR_DEFAUT };
  }
}
