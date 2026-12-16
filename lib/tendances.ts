/** Calculs des graphiques du tableau de bord : mois glissants, comptes par mois, échelle et tracé. */

export type Mois = { cle: string; libelle: string };

const NOMS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** Les « n » derniers mois, du plus ancien au mois en cours ; « aujourdhui » s’écrit AAAA-MM-JJ. */
export function moisGlissants(n: number, aujourdhui: string): Mois[] {
  const annee = Number(aujourdhui.slice(0, 4));
  const mois = Number(aujourdhui.slice(5, 7)) - 1;
  return Array.from({ length: n }, (_, i) => {
    const rang = annee * 12 + mois - (n - 1 - i);
    const m = rang % 12;
    return { cle: `${Math.floor(rang / 12)}-${String(m + 1).padStart(2, "0")}`, libelle: NOMS[m] };
  });
}

/** Additionne par mois ; « jours » s’écrit AAAA-MM-JJ, et un jour hors de la période est ignoré. */
export function sommeParMois(mois: Mois[], jours: string[], poids?: number[]): number[] {
  const rangs = new Map(mois.map((m, i) => [m.cle, i]));
  const totaux = mois.map(() => 0);
  jours.forEach((j, i) => {
    const rang = rangs.get(j.slice(0, 7));
    if (rang !== undefined) totaux[rang] += poids ? poids[i] : 1;
  });
  return totaux;
}

/** Haut de l’axe : un nombre rond, découpé en « parts » graduations entières. */
export function plafond(max: number, parts = 4): number {
  if (max <= parts) return parts;
  const brut = max / parts;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 3, 4, 5, 7.5, 10].map((k) => k * p).find((v) => v >= brut && Number.isInteger(v)) ?? 10 * p;
  return pas * parts;
}

export const graduations = (haut: number, parts = 4) => Array.from({ length: parts + 1 }, (_, i) => (haut / parts) * i);

/** Courbe lissée passant par chaque point, sans descendre sous la ligne de base. */
export function cheminLisse(points: [number, number][], base: number): string {
  if (!points.length) return "";
  const f = (v: number) => v.toFixed(1);
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[Math.max(i - 1, 0)], points[i], points[i + 1], points[Math.min(i + 2, points.length - 1)]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(base, p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(base, p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}
