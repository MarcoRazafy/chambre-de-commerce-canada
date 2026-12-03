import { VARIABLES } from "@/lib/lettre-blocs";

export type Declencheur = "facture" | "adhesion";

export const DECLENCHEURS: Record<Declencheur, { titre: string; delai: string }> = {
  facture: { titre: "Facture impayée", delai: "jours après la date de la facture" },
  adhesion: { titre: "Fin d’adhésion", delai: "jours avant la fin de l’adhésion" },
};

export const estDeclencheur = (v: unknown): v is Declencheur => v === "facture" || v === "adhesion";

export const JOURS_MAX = 365;

export const VARIABLES_RAPPEL = [
  ...VARIABLES,
  { cle: "chambre", libelle: "Nom de la Chambre" },
  { cle: "facture", libelle: "N° de facture" },
  { cle: "objet", libelle: "Objet de la facture" },
  { cle: "montant", libelle: "Montant" },
  { cle: "echeance", libelle: "Fin de l’adhésion" },
  { cle: "jours", libelle: "Nombre de jours" },
  { cle: "lien", libelle: "Lien pour régler" },
] as const;

export const JOURS_PAR_RAPPEL_MAX = 10;

export function listeJours(jours: number | number[]): string {
  const l = [...new Set(Array.isArray(jours) ? jours : [jours])].sort((a, b) => a - b);
  const texte = l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l[l.length - 1]}` : String(l[0] ?? "");
  return `${texte} jour${(l[l.length - 1] ?? 0) > 1 ? "s" : ""}`;
}

export function etapesRappels<R extends { jours: number[] }>(rappels: R[]): (Omit<R, "jours"> & { jours: number })[] {
  return rappels.flatMap((r) => r.jours.map((jours) => ({ ...r, jours })));
}

export function lireJours(saisies: string[]): number[] | string {
  const remplies = saisies.map((s) => s.trim()).filter(Boolean);
  if (!remplies.length) return "Indiquez au moins un nombre de jours.";
  const jours = remplies.map(Number);
  if (jours.some((j) => !Number.isInteger(j) || j < 1 || j > JOURS_MAX)) return `Chaque nombre de jours doit être entre 1 et ${JOURS_MAX}.`;
  const uniques = [...new Set(jours)].sort((a, b) => a - b);
  if (uniques.length > JOURS_PAR_RAPPEL_MAX) return `${JOURS_PAR_RAPPEL_MAX} dates au plus par rappel.`;
  return uniques;
}

export function libelleRappel(r: { declencheur: string; jours: number | number[] }): string {
  const j = listeJours(r.jours);
  return r.declencheur === "adhesion" ? `${j} avant la fin de l’adhésion` : `${j} après la date de la facture`;
}

export function choisirRappel<R extends { jours: number }>(
  rappels: R[],
  ecart: number,
  declencheur: Declencheur,
  dejaFait: (r: R) => boolean,
): { rappel: R; atteints: R[] } | null {
  if (ecart < 0) return null;
  const atteints = rappels.filter((r) => (declencheur === "facture" ? r.jours <= ecart : ecart <= r.jours));
  const restants = atteints.filter((r) => !dejaFait(r));
  if (!restants.length) return null;
  const rappel = restants.reduce((a, b) => ((declencheur === "facture" ? b.jours > a.jours : b.jours < a.jours) ? b : a));
  return { rappel, atteints };
}

export function lettreDeRelance<R extends { jours: number }>(rappels: R[], age: number): R | null {
  if (!rappels.length) return null;
  const atteints = rappels.filter((r) => r.jours <= age);
  const liste = atteints.length ? atteints : rappels;
  return liste.reduce((a, b) => (atteints.length ? b.jours > a.jours : b.jours < a.jours) ? b : a);
}
