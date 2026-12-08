/** Calculs du tableau de bord de l'administration : purs, sans base de données */

const cents = (n: number) => Math.round(n * 100) / 100;

export type Mois = { debut: Date; fin: Date };
type Payee = { sousTotal: number; payeeLe: Date | null };
type Avoir = { sousTotal: number; date: Date };

/** Les n derniers mois civils (UTC), le mois en cours en dernier */
export function derniersMois(maintenant: Date, n: number): Mois[] {
  const a = maintenant.getUTCFullYear();
  const m = maintenant.getUTCMonth();
  return Array.from({ length: n }, (_, i) => {
    const decalage = n - 1 - i;
    return { debut: new Date(Date.UTC(a, m - decalage, 1)), fin: new Date(Date.UTC(a, m - decalage + 1, 1)) };
  });
}

/** Encaissé HT entre deux dates : factures payées, moins les avoirs émis sur des factures payées */
export function encaisseEntre(debut: Date, fin: Date, payees: readonly Payee[], avoirs: readonly Avoir[]): number {
  const dans = (d: Date | null) => !!d && d >= debut && d < fin;
  const entrees = payees.filter((f) => dans(f.payeeLe)).reduce((t, f) => t + f.sousTotal, 0);
  const sorties = avoirs.filter((a) => dans(a.date)).reduce((t, a) => t + a.sousTotal, 0);
  return cents(entrees - sorties);
}

/** Le mois en cours jusqu'à maintenant, et la même durée au début du mois précédent */
export function moisEnCoursEtPrecedent(mois: readonly Mois[], maintenant: Date, payees: readonly Payee[], avoirs: readonly Avoir[]) {
  const courant = mois[mois.length - 1];
  const precedent = mois[mois.length - 2];
  const ecoule = maintenant.getTime() - courant.debut.getTime();
  const finPrecedent = new Date(Math.min(precedent.fin.getTime(), precedent.debut.getTime() + ecoule));
  return {
    actuel: encaisseEntre(courant.debut, maintenant, payees, avoirs),
    precedent: encaisseEntre(precedent.debut, finPrecedent, payees, avoirs),
    jusquAu: new Date(finPrecedent.getTime() - 1),
  };
}

/** Variation relative (0,12 = +12 %) ; null quand il n'y a rien à comparer */
export function variation(actuel: number, precedent: number): number | null {
  if (precedent <= 0) return null;
  return (actuel - precedent) / precedent;
}

/** Nombre de Chambres existant à la fin de chaque mois (le mois en cours : aujourd'hui) */
export function cumulParMois(mois: readonly Mois[], creations: readonly Date[]): number[] {
  return mois.map((m) => creations.filter((d) => d < m.fin).length);
}

/** Part du montant facturé qui a été payé ; null sans facture */
export function tauxEncaissement(factures: readonly { total: number; payeeLe: Date | null }[]): number | null {
  const facture = factures.reduce((t, f) => t + f.total, 0);
  if (facture <= 0) return null;
  return factures.filter((f) => f.payeeLe).reduce((t, f) => t + f.total, 0) / facture;
}

/** Graduations rondes d'un axe qui part de zéro : 1, 2, 2,5 ou 5 × 10ⁿ */
export function graduations(max: number, voulues = 4): number[] {
  if (!(max > 0)) return [0, 25, 50, 75, 100];
  const brut = max / voulues;
  const puissance = 10 ** Math.floor(Math.log10(brut));
  const pas = ([1, 2, 2.5, 5, 10].find((p) => p * puissance >= brut) ?? 10) * puissance;
  const n = Math.ceil(max / pas - 1e-9);
  return Array.from({ length: n + 1 }, (_, i) => cents(i * pas));
}
