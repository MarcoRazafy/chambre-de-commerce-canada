import { parseISO, today } from "@/lib/format";
import type { Member, MemberStatus, RestrictionMembre } from "@/lib/types";

export const PHOTOS_PAR_PRODUIT = 5;

export const BESOINS_PAR_FICHE = 15;

export const RETARD_BLOCAGE_JOURS = 30;

export const RESTRICTIONS: RestrictionMembre[] = ["lecture", "blocage", "aucune"];
export const RESTRICTION_PAR_DEFAUT: RestrictionMembre = "blocage";

export const DELAI_REGLEMENT_JOURS = 30;

export type Devise = "MGA" | "CAD";

export type FormuleId = string;
export interface Formule {
  id: FormuleId;
  pays: string;
  profil: string;
  montant: number;
  devise: Devise;
}

export function libelleFormule(f: Formule | null | undefined): string {
  if (!f) return "Formule à choisir";
  return f.profil;
}

export function fmtMontant(montant: number, devise: Devise): string {
  const nombre = montant.toLocaleString("fr-FR");
  return devise === "CAD" ? `${nombre} $` : `${nombre} Ar`;
}

export function fmtCotisation(f: Formule | null | undefined): string {
  if (!f) return "à définir";
  return fmtMontant(f.montant, f.devise);
}

export function cotisationAnnuelle(f: Formule | null | undefined): string {
  return f ? `${fmtCotisation(f)} / an` : "Cotisation à définir";
}

export const PAGES_TOUJOURS_OUVERTES = [
  "/membre/profil",
  "/membre/cotisations",
  "/membre/contact",
  "/membre/aide",
  "/membre/support-it",
];

export const ADHESION_PENDING: MemberStatus[] = ["candidature", "en_attente"];

export const HORS_ANNUAIRE: MemberStatus[] = ["candidature", "refusee"];

export function joursDeRetard(m: Member | null | undefined): number {
  if (!m?.retardDepuis) return 0;
  const diff = today().getTime() - parseISO(m.retardDepuis).getTime();
  return Math.max(0, Math.floor(diff / 86_400_000));
}

export const blocageDe = (m: Member | null | undefined) => m?.blocageJours ?? RETARD_BLOCAGE_JOURS;

/** Ce qui arrive au membre une fois le délai de retard dépassé (rien s’il fait l’objet d’une exception) */
export const restrictionDe = (m: Member | null | undefined): RestrictionMembre =>
  m?.jamaisRestreint ? "aucune" : (m?.restriction ?? RESTRICTION_PAR_DEFAUT);

/** Délai de retard avant restriction, ou null si le membre ne sera jamais restreint */
export const seuilRestriction = (m: Member | null | undefined): number | null =>
  restrictionDe(m) === "aucune" ? null : blocageDe(m);

const delaiDepasse = (m: Member | null | undefined): m is Member =>
  !!m && m.statut === "en_retard" && restrictionDe(m) !== "aucune" && joursDeRetard(m) > blocageDe(m);

export function retardBloque(m: Member | null | undefined): boolean {
  return delaiDepasse(m) && restrictionDe(m) === "blocage";
}

/** Retard au-delà du délai, en lecture seule : le membre consulte tout, mais ne s’inscrit, ne réserve, ne publie ni ne télécharge plus */
export function retardLectureSeule(m: Member | null | undefined): boolean {
  return delaiDepasse(m) && restrictionDe(m) === "lecture";
}

export function isAccessLocked(m: Member | null | undefined): boolean {
  if (!m) return false;
  return ADHESION_PENDING.includes(m.statut) || retardBloque(m);
}

export type LockReason = "adhesion_en_attente" | "retard_bloquant" | null;

export function lockReason(m: Member | null | undefined): LockReason {
  if (!m) return null;
  if (ADHESION_PENDING.includes(m.statut)) return "adhesion_en_attente";
  if (retardBloque(m)) return "retard_bloquant";
  return null;
}

export function isOverdueWarning(m: Member | null | undefined): boolean {
  return !!m && m.statut === "en_retard" && !retardBloque(m) && !retardLectureSeule(m);
}

/** Le membre ne peut pas agir (s’inscrire, réserver, publier, télécharger) : adhésion en attente, accès bloqué ou lecture seule */
export function actionsFermees(m: Member | null | undefined): boolean {
  return isAccessLocked(m) || retardLectureSeule(m);
}

export const MESSAGE_LECTURE_SEULE =
  "Votre cotisation est en retard : votre espace est en lecture seule jusqu’à son règlement.";
