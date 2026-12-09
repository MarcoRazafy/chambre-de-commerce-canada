import { DELAI_REGLEMENT_JOURS } from "@/lib/membership";

export type VueAgenda = "mois" | "semaine" | "liste";

export type EspaceAgenda = "membre" | "admin";

export const espaceDe = (chemin: string): EspaceAgenda =>
  chemin === "/admin" ||
  chemin.startsWith("/admin/") ||
  chemin.startsWith("/admin?")
    ? "admin"
    : "membre";

export const JOURS_LISTE = 60;

const versDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const versISO = (d: Date) => d.toISOString().slice(0, 10);

export function estJourISO(v: string | null | undefined): v is string {
  return !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && versISO(versDate(v)) === v;
}

export function ajouterJours(iso: string, n: number): string {
  const d = versDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return versISO(d);
}

export function ecartJours(a: string, b: string): number {
  return Math.round(
    (versDate(b).getTime() - versDate(a).getTime()) / 86_400_000,
  );
}

export const debutMois = (iso: string) => `${iso.slice(0, 7)}-01`;

export function ajouterMois(iso: string, n: number): string {
  const d = versDate(debutMois(iso));
  d.setUTCMonth(d.getUTCMonth() + n);
  return versISO(d);
}

export const finMois = (iso: string) => ajouterJours(ajouterMois(iso, 1), -1);

export const rangSemaine = (iso: string) => (versDate(iso).getUTCDay() + 6) % 7;

export const debutSemaine = (iso: string) =>
  ajouterJours(iso, -rangSemaine(iso));

export function joursSemaine(iso: string): string[] {
  const lundi = debutSemaine(iso);
  return Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
}

export function grilleMois(iso: string): string[][] {
  const fin = finMois(iso);
  const semaines: string[][] = [];
  for (let l = debutSemaine(debutMois(iso)); l <= fin; l = ajouterJours(l, 7)) {
    semaines.push(joursSemaine(l));
  }
  return semaines;
}

export function periodeVoisine(
  vue: VueAgenda,
  iso: string,
  sens: 1 | -1,
): string {
  if (vue === "mois") return ajouterMois(iso, sens);
  if (vue === "semaine") return ajouterJours(debutSemaine(iso), 7 * sens);
  return ajouterJours(iso, JOURS_LISTE * sens);
}

export function fmtJour(
  iso: string,
  opts: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  },
): string {
  const texte = versDate(iso).toLocaleDateString("fr-FR", {
    ...opts,
    timeZone: "UTC",
  });
  return opts.day && iso.endsWith("-01") && opts.month
    ? texte.replace(/(^|\s)1(?=\s)/, "$11er")
    : texte;
}

const majuscule = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export function jourRelatif(iso: string, aujourdhui: string): string {
  const ecart = ecartJours(aujourdhui, iso);
  if (ecart === 0) return "Aujourd’hui";
  if (ecart === 1) return "Demain";
  if (ecart === -1) return "Hier";
  return majuscule(
    fmtJour(iso, {
      weekday: "long",
      day: "numeric",
      month: "long",
      ...(iso.slice(0, 4) === aujourdhui.slice(0, 4)
        ? {}
        : { year: "numeric" }),
    }),
  );
}

export function estHeure(v: string | null | undefined): v is string {
  return !!v && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

export function enMinutes(heure: string): number {
  const [h, m] = heure.split(":").map(Number);
  return h * 60 + m;
}

export const fmtHeure = (heure: string) => heure.replace(":", " h ");

export function plageHoraire(
  debut: string | null | undefined,
  fin: string | null | undefined,
): string | null {
  if (!debut) return null;
  return fin ? `${fmtHeure(debut)} – ${fmtHeure(fin)}` : fmtHeure(debut);
}

export const echeanceFacture = (dateISO: string, delai = DELAI_REGLEMENT_JOURS) =>
  ajouterJours(dateISO, delai);

export function ajouterAns(iso: string, n: number): string {
  const [annee, mois, jour] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(annee + n, mois - 1, jour));
  if (d.getUTCMonth() !== mois - 1) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

export const estFactureCotisation = (objet: string) =>
  /^cotisation/i.test(objet);

export function dernierReglementCotisation(
  factures: { date: string; objet: string; statut: string }[],
): string | null {
  const dates = factures
    .filter((f) => f.statut === "payee" && estFactureCotisation(f.objet))
    .map((f) => f.date)
    .sort();
  return dates.at(-1) ?? null;
}

export function renouvellementCotisation({
  factures,
  adhesion,
  aJour,
}: {
  factures: { date: string; objet: string; statut: string }[];
  adhesion?: string | null;
  aJour: boolean;
}): string | null {
  const dernier = dernierReglementCotisation(factures);
  if (dernier) return ajouterAns(dernier, 1);
  return aJour && adhesion ? ajouterAns(adhesion, 1) : null;
}
