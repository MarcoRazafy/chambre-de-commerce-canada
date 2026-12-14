import { cadreVisible, type CadreLogo } from "@/lib/cadre-logo";
import { chambreCouranteOuRien, hoteActuel } from "@/lib/chambre-courante";
import type { CouleursPage } from "@/lib/couleurs-evenement";
import { prisma } from "@/lib/db";
import { couleursChambre } from "@/lib/evenements-publics";
import { getProfilChambre } from "@/lib/profil-chambre";
import type { ProfilChambre } from "@/lib/profil-chambre-defauts";
import { LOGO_EVENEMENTS, tailleLogo } from "@/lib/taille-logo";

/** Ce qui habille les pages publiques d'une Chambre : logo, nom, couleurs et image de fond du thème « Pages publiques » */
export type CadreChambre = { profil: ProfilChambre; cadreLogo: CadreLogo | null; tailleLogo: number; nomLogo: boolean; couleurs: CouleursPage; fond: string | null };

/** Le cadre de la Chambre courante (prisma déjà restreint à elle) */
export async function cadreChambre(): Promise<CadreChambre> {
  const [profil, couleurs, reglages] = await Promise.all([
    getProfilChambre(),
    couleursChambre(),
    prisma.profilChambre.findFirst({ select: { tailleLogoEvenements: true, nomLogoEvenements: true, imagePagesPubliques: true } }),
  ]);
  return {
    profil,
    cadreLogo: await cadreVisible(profil.logo),
    tailleLogo: tailleLogo(reglages?.tailleLogoEvenements, LOGO_EVENEMENTS),
    nomLogo: reglages?.nomLogoEvenements ?? true,
    couleurs,
    fond: reglages?.imagePagesPubliques || null,
  };
}

/** Le cadre de la Chambre de la page (son adresse, ou ?chambre= sur l'adresse partagée) ; null sur l'espace équipe et sans Chambre */
export async function cadreChambreDeLaPage(): Promise<CadreChambre | null> {
  const ici = await hoteActuel();
  if (ici.partage === "equipe") return null;
  if (!ici.chambreId && !(await chambreCouranteOuRien())) return null;
  return cadreChambre();
}
