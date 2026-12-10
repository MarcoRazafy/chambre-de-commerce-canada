/** Hauteur du logo de la Chambre (px), réglée dans Mon entreprise › Identité visuelle */
export type BornesLogo = { defaut: number; min: number; max: number };

/** Page de connexion et d’adhésion : en haut du panneau de gauche, ou au-dessus du formulaire quand la Chambre a une photo de couverture */
export const logoConnexion = (couverture: boolean): BornesLogo => ({ defaut: couverture ? 128 : 56, min: 32, max: 200 });
/** Barre du haut des pages d’événements */
export const LOGO_EVENEMENTS: BornesLogo = { defaut: 44, min: 28, max: 96 };
/** Haut de la barre latérale des espaces ; sans logo de Chambre, celui de L’Alliée Virtuelle est un peu plus petit */
export const logoMenu = (aLogo: boolean): BornesLogo => ({ defaut: aLogo ? 112 : 96, min: 48, max: 160 });

const valide = (v: unknown, b: BornesLogo): v is number => typeof v === "number" && Number.isInteger(v) && v >= b.min && v <= b.max;

/** La hauteur réglée, ou celle par défaut */
export const tailleLogo = (v: number | null | undefined, b: BornesLogo): number => (valide(v, b) ? v : b.defaut);

/** La hauteur réglée seulement (rien si la Chambre garde la taille par défaut) */
export const tailleReglee = (v: number | null | undefined, b: BornesLogo): number | undefined => (valide(v, b) ? v : undefined);

/** Saisie du formulaire : vide → null (taille par défaut) ; hors bornes → undefined (refusée) */
export function lireTailleLogo(saisie: string, b: BornesLogo): number | null | undefined {
  if (!saisie.trim()) return null;
  const n = Number(saisie);
  return valide(n, b) ? n : undefined;
}
