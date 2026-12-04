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

/** Pages publiques d'une Chambre : couleur de leur barre du haut (celle de l'événement, sinon celle de la Chambre) */
export async function viewportPagePublique(slug: string, evenementId?: string): Promise<Viewport> {
  try {
    const s = slug.trim().toLowerCase();
    const chambreId = /^[a-z0-9-]{1,63}$/.test(s) ? await chambreDuSlug(s) : null;
    if (!chambreId) return { themeColor: BARRE_NAVIGATEUR_DEFAUT };
    const [p, e] = await Promise.all([
      prismaSysteme.profilChambre.findUnique({ where: { chambreId }, select: { couleurHaut: true, couleurEvenementHaut: true } }),
      evenementId && /^[A-Za-z0-9_-]{1,64}$/.test(evenementId)
        ? prismaSysteme.event.findFirst({ where: { id: evenementId, chambreId, public: true }, select: { couleurHaut: true } })
        : null,
    ]);
    return { themeColor: couleur(e?.couleurHaut) ?? couleur(p?.couleurEvenementHaut) ?? couleur(p?.couleurHaut) ?? BARRE_NAVIGATEUR_DEFAUT };
  } catch {
    return { themeColor: BARRE_NAVIGATEUR_DEFAUT };
  }
}
