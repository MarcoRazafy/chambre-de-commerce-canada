/** Pages des réglages de la Chambre (menu Paramètres, Finances et Mon entreprise) ; les délais de paiement sont en bas des Rappels */
export const PAGE_COURRIELS = "/admin/parametres";
export const PAGE_COURRIEL_BILLET = "/admin/parametres/billet";
export const PAGE_DELAIS = "/admin/rappels#delais";
export const PAGE_PASSERELLES = "/admin/passerelles";
export const PAGE_IDENTITE = "/admin/entreprise?onglet=identite";
export const PAGE_RESEAUX = "/admin/entreprise#reseaux";
export const PAGE_FORMULES = "/admin/entreprise?onglet=formules";

/** Anciens onglets de /admin/parametres?onglet=… : liens déjà envoyés, retours Stripe en cours */
const ANCIENS_ONGLETS: Record<string, string> = {
  formules: PAGE_FORMULES,
  couleurs: PAGE_IDENTITE,
  reseaux: PAGE_RESEAUX,
  cotisations: PAGE_DELAIS,
  paiements: PAGE_PASSERELLES,
};

/** Nouvelle adresse d'un ancien onglet, en gardant les autres paramètres (stripe, msg, ton) ; null sinon */
export function pageDeLAncienOnglet(sp: Record<string, string | string[] | undefined>): string | null {
  const onglet = typeof sp.onglet === "string" ? sp.onglet : "";
  const cible = Object.hasOwn(ANCIENS_ONGLETS, onglet) ? ANCIENS_ONGLETS[onglet] : null;
  if (!cible) return null;
  const [chemin, ancre] = cible.split("#");
  const [base, requete] = chemin.split("?");
  const params = new URLSearchParams(requete);
  for (const [k, v] of Object.entries(sp)) if (k !== "onglet" && typeof v === "string") params.set(k, v);
  const suite = params.toString();
  return `${base}${suite ? `?${suite}` : ""}${ancre ? `#${ancre}` : ""}`;
}
