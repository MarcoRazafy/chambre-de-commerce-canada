import "server-only";

import { prisma } from "@/lib/db";
import { completerProfil, couleurValide, type ProfilChambre } from "@/lib/profil-chambre-defauts";
import { logoMenu, tailleReglee } from "@/lib/taille-logo";
import { textesBarres } from "@/lib/couleurs";
import { chambreCouranteOuRien, hoteActuel } from "@/lib/chambre-courante";
import type { ApercuChambre } from "@/components/public/EcranPassage";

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

/** Pour l’écran d’attente de la connexion : la Chambre de cette adresse si on la connaît déjà (pas dans l’espace partagé de l’équipe) */
export async function apercuChambreConnue(): Promise<ApercuChambre | null> {
  const ici = await hoteActuel();
  if (ici.partage === "equipe" || !(ici.chambreId || (await chambreCouranteOuRien()))) return null;
  const brut = await getProfilChambreBrut();
  const { nom, logo } = completerProfil(brut);
  const logoBarre = brut?.logo?.trim() || null;
  const textes = textesBarres({
    principale: brut?.couleurPrincipale ?? null,
    laterale: brut?.couleurLaterale ?? null,
    laterale2: brut?.couleurLaterale2 ?? null,
    haut: brut?.couleurHaut ?? null,
    texteLaterale: brut?.couleurTexteLaterale,
    texteHaut: brut?.couleurTexteHaut,
  });
  return { nom, logo, logoMenu: logoBarre, tailleMenu: tailleReglee(brut?.tailleLogoMenu, logoMenu(Boolean(logoBarre))), texteLaterale: textes.laterale, texteHaut: textes.haut };
}

export async function getProfilChambre(): Promise<ProfilChambre> {
  return completerProfil(await getProfilChambreBrut());
}
