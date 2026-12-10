export type ConfigPlateforme = {
  nom: string;
  forfait: number;
  parUtilisateur: number;
  tps: number;
  tvq: number;
  jourFacturation: number;
};

const nombre = (v: string | undefined, defaut: number) => {
  const n = Number(String(v ?? "").replace(",", "."));
  return v !== undefined && v.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : defaut;
};

export function configPlateforme(env: Record<string, string | undefined> = process.env): ConfigPlateforme {
  return {
    nom: env.PLATEFORME_NOM?.trim() || "L’Alliée Virtuelle",
    forfait: nombre(env.PLATEFORME_FORFAIT, 100),
    parUtilisateur: nombre(env.PLATEFORME_PRIX_UTILISATEUR, 15),
    tps: nombre(env.PLATEFORME_TPS, 5),
    tvq: nombre(env.PLATEFORME_TVQ, 9.975),
    jourFacturation: Math.min(28, Math.max(1, Math.round(nombre(env.PLATEFORME_JOUR_FACTURATION, 1)))),
  };
}

const cents = (n: number) => Math.round(n * 100) / 100;

export const UTILISATEURS_OFFERTS = 1;

export type PrixOffre = { forfait: number; parUtilisateur: number; utilisateursOfferts: number };
export const offreGratuite = (o: Pick<PrixOffre, "forfait" | "parUtilisateur">) => o.forfait <= 0 && o.parUtilisateur <= 0;

export function lirePrixFonctions(v: unknown): Record<string, number> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v).filter(([, n]) => typeof n === "number" && Number.isFinite(n) && n >= 0));
}

export type OffreALaCarte = { forfait: number; surMesure: boolean; prixFonctions: unknown; fonctions: readonly string[] };
export function forfaitOffre(o: OffreALaCarte, choisies: readonly string[]): number {
  if (!o.surMesure) return o.forfait;
  const prix = lirePrixFonctions(o.prixFonctions);
  return cents(o.fonctions.filter((f) => choisies.includes(f)).reduce((t, f) => t + (prix[f] ?? 0), o.forfait));
}

export const utilisateursPayants = (utilisateurs: number, offerts = UTILISATEURS_OFFERTS) => Math.max(0, utilisateurs - offerts);

/** Durées d'abonnement, en mois, payées d'avance : l'année ou 3 mois */
export const DUREES = [12, 3] as const;
export type Duree = (typeof DUREES)[number];
export const lireDuree = (v: unknown): Duree => (Number(v) === 3 ? 3 : 12);
export const libelleDuree = (mois: number) => (mois === 12 ? "un an" : mois === 1 ? "un mois" : `${mois} mois`);
/** « d’un an », « de 3 mois » : abonnement d’un an */
export const dureeDe = (mois: number) => (mois === 12 ? "d’un an" : mois === 1 ? "d’un mois" : `de ${mois} mois`);

/** Prix pour `mois` mois d'un montant annuel */
export const prixPeriode = (annuel: number, mois: number) => cents((annuel * mois) / 12);

/** Abonnement de `mois` mois : le forfait est annuel, chaque compte d'équipe en plus se paie au mois */
export function facturePlateforme(utilisateurs: number, c: ConfigPlateforme, offerts: number, mois: number) {
  const payants = utilisateursPayants(utilisateurs, offerts);
  const forfait = prixPeriode(c.forfait, mois);
  const equipe = cents(payants * c.parUtilisateur * mois);
  const sousTotal = cents(forfait + equipe);
  const tps = cents((sousTotal * c.tps) / 100);
  const tvq = cents((sousTotal * c.tvq) / 100);
  return { mois, forfait, payants, offerts: utilisateurs - payants, equipe, sousTotal, tps, tvq, total: cents(sousTotal + tps + tvq) };
}

export const payantsFacture = (f: { forfait: number; sousTotal: number; parUtilisateur: number; mois: number }) =>
  f.parUtilisateur > 0 ? Math.round((f.sousTotal - f.forfait) / (f.parUtilisateur * f.mois)) : 0;

/** Date ISO décalée de `mois` mois, au même jour (ramené au dernier jour d'un mois plus court) */
export function ajouterMois(iso: string, mois: number): string {
  const [a, m, j] = iso.split("-").map(Number);
  const debut = new Date(Date.UTC(a, m - 1 + mois, 1));
  const dernier = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth() + 1, 0)).getUTCDate();
  return `${debut.getUTCFullYear()}-${String(debut.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(j, dernier)).padStart(2, "0")}`;
}

/** Dernier jour couvert par une facture de `mois` mois émise le `iso` */
export function finPeriode(iso: string, mois: number): string {
  const suite = new Date(`${ajouterMois(iso, mois)}T00:00:00Z`);
  suite.setUTCDate(suite.getUTCDate() - 1);
  return suite.toISOString().slice(0, 10);
}

type Derniere = { date: string; mois: number } | null;

/** Date de la prochaine facture : la fin de la période de la dernière, sinon (aucune, ou une période entière manquée) le prochain jour de facturation */
export function prochaineDateFacture(derniere: Derniere, aujourdhui: string, jour: number, duree: number): string {
  if (derniere) {
    const suite = ajouterMois(derniere.date, derniere.mois);
    if (ajouterMois(suite, duree) > aujourdhui) return suite;
  }
  return prochaineFacturation(aujourdhui, jour);
}

/** Date de la facture à émettre aujourd'hui, ou null s'il n'y en a pas */
export function dateFactureDue(derniere: Derniere, aujourdhui: string, jour: number, duree: number): string | null {
  if (derniere) {
    const suite = ajouterMois(derniere.date, derniere.mois);
    if (ajouterMois(suite, duree) > aujourdhui) return suite <= aujourdhui ? suite : null;
  }
  return dateFactureDuMois(aujourdhui, jour);
}

export function prochaineFacturation(aujourdhui: string, jour: number): string {
  const [a, m, j] = aujourdhui.split("-").map(Number);
  const [an, mois] = j <= jour ? [a, m] : m === 12 ? [a + 1, 1] : [a, m + 1];
  return `${an}-${String(mois).padStart(2, "0")}-${String(jour).padStart(2, "0")}`;
}

const DOLLARS = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });
export const fmtDollars = (n: number) => DOLLARS.format(n);
export const fmtPourcent = (n: number) => `${String(n).replace(".", ",")} %`;

export const numeroFacturePlateforme = (date: string) => `PLT-${date.slice(0, 7)}`;

export function dateFactureDuMois(aujourdhui: string, jour: number): string | null {
  const date = `${aujourdhui.slice(0, 8)}${String(jour).padStart(2, "0")}`;
  return aujourdhui >= date ? date : null;
}

/** Numéro de la facture qui remplace une facture annulée : PLT-2026-12-2, puis -3… */
export function numeroFactureRefaite(numero: string, existants: readonly string[]): string {
  const base = numero.match(/^PLT-\d{4}-\d{2}/)?.[0] ?? numero;
  let n = 2;
  while (existants.includes(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** Avoirs numérotés à la suite dans l'année : AV-2026-001, AV-2026-002… */
export const numeroAvoir = (annee: string, rang: number) => `AV-${annee}-${String(rang).padStart(3, "0")}`;

export type MontantsTaxes = { sousTotal: number; tps: number; tvq: number; total: number };

/** Ce qu'il reste à créditer sur une facture, une fois ses avoirs déduits */
export function resteACrediter(f: MontantsTaxes, avoirs: readonly MontantsTaxes[]): MontantsTaxes {
  const reste = (k: keyof MontantsTaxes) => cents(f[k] - avoirs.reduce((t, a) => t + a[k], 0));
  return { sousTotal: reste("sousTotal"), tps: reste("tps"), tvq: reste("tvq"), total: reste("total") };
}

/** Montants d'un avoir de `montant` TTC : le reste exact s'il solde la facture, sinon réparti selon ses taux */
export function montantsAvoir(
  f: MontantsTaxes & { tauxTps: number; tauxTvq: number },
  avoirs: readonly MontantsTaxes[],
  montant: number,
): MontantsTaxes | null {
  const reste = resteACrediter(f, avoirs);
  const m = cents(montant);
  if (!Number.isFinite(m) || m <= 0 || m > reste.total) return null;
  if (m === reste.total) return reste;
  const sousTotal = cents(m / (1 + (f.tauxTps + f.tauxTvq) / 100));
  const tps = cents((sousTotal * f.tauxTps) / 100);
  return { sousTotal, tps, tvq: cents(m - sousTotal - tps), total: m };
}
