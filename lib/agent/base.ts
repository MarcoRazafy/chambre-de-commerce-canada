export type BulleAgent =
  | { type: "moi"; texte: string }
  | { type: "texte"; texte: string }
  | { type: "proposition"; toolUseId: string; resume: string; etat?: "confirmee" | "annulee" | "corrigee" }
  | { type: "resultat"; ok: boolean; message: string; lien?: string }
  | { type: "erreur"; texte: string };

export type ReponseAgent = {
  messages?: unknown[];
  bulles?: BulleAgent[];
  erreur?: string;
};

export const TOURS_MAX = 8;
export const MESSAGES_MAX = 80;

/** Claude si sa clé est là, sinon Gemini (offre gratuite, pour les essais). */
export const iaBranchee = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim());

/** Un paragraphe, ou une liste quand les lignes commencent par un tiret. */
export type BlocTexte = { liste: boolean; lignes: string[] };
const PUCE = /^[-•*–]\s+/;

export function decouperTexte(texte: string): BlocTexte[] {
  const blocs: BlocTexte[] = [];
  let ouvert = false;
  for (const brute of texte.split("\n")) {
    const ligne = brute.trim();
    if (!ligne) {
      ouvert = false;
      continue;
    }
    const liste = PUCE.test(ligne);
    const contenu = liste ? ligne.replace(PUCE, "") : ligne;
    const dernier = blocs.at(-1);
    if (dernier && dernier.liste === liste && (ouvert || liste)) dernier.lignes.push(contenu);
    else blocs.push({ liste, lignes: [contenu] });
    ouvert = true;
  }
  return blocs;
}

/** « **mot** » devient un passage en gras, sans les étoiles. */
export const segmentsGras = (ligne: string) =>
  ligne
    .split(/\*\*(.+?)\*\*/g)
    .map((t, i) => ({ t: t.replaceAll("**", ""), gras: i % 2 === 1 }))
    .filter((s) => s.t);

export type Segment = { t: string; gras: boolean; lien?: string };
const LIEN = /\[([^\]\n]+)\]\((\/admin[\w\-/?=&%.]*)\)/g;

/** Découpe une ligne en texte, gras et liens ; seuls les liens vers le back-office sont gardés. */
export function segmentsLigne(ligne: string): Segment[] {
  const segments: Segment[] = [];
  let debut = 0;
  for (const m of ligne.matchAll(LIEN)) {
    segments.push(...segmentsGras(ligne.slice(debut, m.index)));
    segments.push({ t: m[1].replaceAll("**", ""), gras: false, lien: m[2] });
    debut = m.index + m[0].length;
  }
  return [...segments, ...segmentsGras(ligne.slice(debut))];
}

const ID = "([a-z0-9][\\w-]{5,})";
const PAGES: [RegExp, string][] = [
  [new RegExp(`^/admin/membres/${ID}`), "la fiche du membre d’identifiant"],
  [new RegExp(`^/admin/evenements/${ID}`), "l’événement d’identifiant"],
  [new RegExp(`^/admin/newsletter/${ID}`), "la newsletter d’identifiant"],
  [new RegExp(`^/admin/paiements/${ID}`), "la facture d’identifiant"],
  [new RegExp(`^/admin/messagerie\\?(?:[^#]*&)?t=${ID}`), "la conversation d’identifiant"],
];
const FAUX_ID = new Set(["nouveau", "nouvelle", "statistiques", "export", "export-seuls"]);

/** Adresse de la page ouverte, si elle est bien une page du back-office. */
export const pageSure = (page: unknown) => (typeof page === "string" && /^\/admin[\w\-/?=&%.]{0,200}$/.test(page) ? page : null);

/** Ce que l’équipe a sous les yeux, pour que « ce membre » ou « cet événement » ait un sens. */
export function contextePage(page: unknown): string | null {
  const adresse = pageSure(page);
  if (!adresse) return null;
  for (const [motif, quoi] of PAGES) {
    const id = adresse.match(motif)?.[1];
    if (id && !FAUX_ID.has(id)) return `${quoi} ${id}`;
  }
  return null;
}

type Bloc = { type: string; text?: string };
type Message = { role: string; content: string | Bloc[] };

export function ajouterQuestion(messages: Message[], texte: string): Message[] {
  const derniere = messages.at(-1);
  if (derniere?.role === "user") {
    const contenu = typeof derniere.content === "string" ? [{ type: "text", text: derniere.content }] : derniere.content;
    return [...messages.slice(0, -1), { role: "user", content: [...contenu, { type: "text", text: texte }] }];
  }
  return [...messages, { role: "user", content: [{ type: "text", text: texte }] }];
}
