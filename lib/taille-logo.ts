/** Hauteur du logo de la Chambre (px) : page de connexion et d’adhésion, barre du haut des pages d’événements */
export type BornesLogo = { defaut: number; min: number; max: number };

export const LOGO_CONNEXION: BornesLogo = { defaut: 56, min: 32, max: 120 };
export const LOGO_EVENEMENTS: BornesLogo = { defaut: 44, min: 28, max: 96 };

const valide = (v: unknown, b: BornesLogo): v is number => typeof v === "number" && Number.isInteger(v) && v >= b.min && v <= b.max;

/** La hauteur réglée, ou celle par défaut */
export const tailleLogo = (v: number | null | undefined, b: BornesLogo): number => (valide(v, b) ? v : b.defaut);

/** La hauteur réglée seulement (rien si la Chambre garde la taille par défaut) */
export const tailleReglee = (v: number | null | undefined, b: BornesLogo): number | undefined => (valide(v, b) ? v : undefined);

/** Saisie du formulaire : vide ou taille par défaut → null (suit la taille par défaut) ; hors bornes → undefined (refusée) */
export function lireTailleLogo(saisie: string, b: BornesLogo): number | null | undefined {
  if (!saisie.trim()) return null;
  const n = Number(saisie);
  if (!valide(n, b)) return undefined;
  return n === b.defaut ? null : n;
}
