import "server-only";

import { prisma } from "@/lib/db";
import { completerProfil, couleurValide, type ProfilChambre } from "@/lib/profil-chambre-defauts";
import { logoMenu, tailleReglee } from "@/lib/taille-logo";

export function getProfilChambreBrut() {
  return prisma.profilChambre.findFirst();
}

export async function logoPourCourriel(): Promise<string | undefined> {
  try {
    return (await getProfilChambre()).logo;
  } catch (e) {
    console.error("[courriel] logo de l'entreprise illisible, logo par défaut utilisé", e);
    return undefined;
  }
}

/** Couleur principale de la Chambre pour les lettres et rappels ; null : couleurs par défaut */
export async function couleurPrincipaleChambre(): Promise<string | null> {
  try {
    return couleurValide((await prisma.profilChambre.findFirst({ select: { couleurPrincipale: true } }))?.couleurPrincipale);
  } catch (e) {
    console.error("[courriel] couleur de la Chambre illisible, couleur par défaut utilisée", e);
    return null;
  }
}

export async function marqueDeLaChambre(): Promise<{ logo: string | null; nom: string; taille?: number }> {
  const brut = await getProfilChambreBrut();
  const logo = brut?.logo?.trim() || null;
  return { logo, nom: completerProfil(brut).nom, taille: tailleReglee(brut?.tailleLogoMenu, logoMenu(Boolean(logo))) };
}

export async function getProfilChambre(): Promise<ProfilChambre> {
  return completerProfil(await getProfilChambreBrut());
}
