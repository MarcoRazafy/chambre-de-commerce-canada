/** Plafond par personne, gardé en mémoire du serveur : il protège le quota de l’IA d’un emballement. */
export const PAR_MINUTE = 30;
export const PAR_JOUR = 400;
const MINUTE = 60_000;
const JOUR = 86_400_000;
const envois = new Map<string, number[]>();

export function demandeAutorisee(cle: string, maintenant = Date.now()): boolean {
  const recents = (envois.get(cle) ?? []).filter((t) => t > maintenant - JOUR);
  const plein = recents.length >= PAR_JOUR || recents.filter((t) => t > maintenant - MINUTE).length >= PAR_MINUTE;
  if (!plein) recents.push(maintenant);
  envois.set(cle, recents);
  return !plein;
}
