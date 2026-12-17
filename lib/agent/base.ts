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

/** Une conversation : ce que l’assistant relit (messages) et ce que l’écran affiche (fil). */
export type EtatConversation = { messages: unknown[]; fil: BulleAgent[] };
export type ConversationResumee = { id: string; titre: string; majLe: string };

export const FIL_MAX = 400;
// Le dernier échange peut dépasser un peu la limite d’envoi : on le garde quand même.
const MESSAGES_GARDES_MAX = MESSAGES_MAX + 2 * TOURS_MAX + 4;
const TITRE_MAX = 60;
const chaine = (v: unknown) => typeof v === "string";

function bulleValide(b: unknown): b is BulleAgent {
  if (!b || typeof b !== "object") return false;
  const v = b as Record<string, unknown>;
  if (v.type === "moi" || v.type === "texte" || v.type === "erreur") return chaine(v.texte);
  if (v.type === "proposition") return chaine(v.toolUseId) && chaine(v.resume) && (v.etat === undefined || v.etat === "confirmee" || v.etat === "annulee" || v.etat === "corrigee");
  if (v.type === "resultat") return typeof v.ok === "boolean" && chaine(v.message) && (v.lien === undefined || chaine(v.lien));
  return false;
}

/** Relit une conversation gardée (navigateur ou base) ; rien si elle n’a pas la bonne forme. */
export function lireEtatConversation(brut: unknown): EtatConversation | null {
  if (!brut || typeof brut !== "object") return null;
  const { messages, fil } = brut as Record<string, unknown>;
  if (!Array.isArray(messages) || !Array.isArray(fil)) return null;
  if (messages.length > MESSAGES_GARDES_MAX || fil.length > FIL_MAX || !fil.every(bulleValide)) return null;
  return { messages, fil };
}

/** Le titre d’une conversation : sa première demande, sur une ligne. */
export function titreConversation(fil: BulleAgent[]): string | null {
  const premiere = fil.find((b) => b.type === "moi");
  const texte = premiere?.type === "moi" ? premiere.texte.replace(/\s+/g, " ").trim() : "";
  if (!texte) return null;
  return texte.length > TITRE_MAX ? `${texte.slice(0, TITRE_MAX - 1).trimEnd()}…` : texte;
}

const memeJour = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** « 14:05 » aujourd’hui, « Hier », puis « 12 déc. » (avec l’année si ce n’est plus la même). */
export function quandConversation(iso: string, maintenant = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  if (memeJour(d, maintenant)) return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const hier = new Date(maintenant);
  hier.setDate(hier.getDate() - 1);
  if (memeJour(d, hier)) return "Hier";
  return d.toLocaleDateString("fr-CA", { day: "numeric", month: "short", ...(d.getFullYear() === maintenant.getFullYear() ? {} : { year: "numeric" }) });
}
