import { fmtMoney } from "@/lib/format";
import { enTexte } from "@/lib/texte-enrichi";

export type InfosPartage = {
  titre: string;
  date: string;
  debut: string | null;
  fin: string | null;
  lieu: string;
  heure: string;
  tarif: string | null;
};

const enDate = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function quandPartage(i: Pick<InfosPartage, "date" | "debut" | "fin">): string {
  const jour = majuscule(enDate(i.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }));
  if (!i.debut) return jour;
  return `${jour}, ${i.fin ? `${i.debut} – ${i.fin}` : i.debut}`;
}

export const dateCourte = (iso: string) =>
  enDate(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function tarifPartage(publics: { prix: number }[], membres: { prix: number }[] = []): string | null {
  if (!publics.length) return null;
  const prix = publics.map((b) => b.prix);
  const bas = Math.min(...prix);
  const tous = Math.max(...prix) === bas;
  const base = bas === 0 && tous ? "Gratuit" : tous ? fmtMoney(bas) : bas === 0 ? "Gratuit ou payant selon le billet" : `Billets dès ${fmtMoney(bas)}`;
  const membresGratuits = bas > 0 && membres.some((b) => b.prix === 0);
  return membresGratuits ? `${base} · gratuit pour les membres` : base;
}

export function messagePartage(i: InfosPartage, url: string): string {
  return [
    i.titre,
    `📅 ${quandPartage(i)}${i.debut && i.heure ? ` · ${i.heure}` : ""}`,
    i.lieu ? `📍 ${i.lieu}` : "",
    i.tarif ? `🎟️ ${i.tarif}` : "",
    `Inscription : ${url}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function messageCourt(i: InfosPartage): string {
  return [i.titre, dateCourte(i.date), i.lieu].filter(Boolean).join(" · ");
}

export function descriptionApercu(i: InfosPartage, desc: string): string {
  const entete = [quandPartage(i), i.lieu, i.tarif].filter(Boolean).join(" · ");
  const texte = enTexte(desc).replace(/\s+/g, " ").trim();
  const complet = texte ? `${entete}. ${texte}` : entete;
  return complet.length <= 300 ? complet : `${complet.slice(0, 297).trimEnd()}…`;
}

export type Reseau = "linkedin" | "facebook" | "whatsapp" | "x" | "email";

export function liensReseaux(titre: string, message: string, court: string, url: string): Record<Reseau, string> {
  const e = encodeURIComponent;
  return {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`,
    whatsapp: `https://wa.me/?text=${e(message)}`,
    x: `https://x.com/intent/post?text=${e(court)}&url=${e(url)}`,
    email: `mailto:?subject=${e(titre)}&body=${e(message)}`,
  };
}
