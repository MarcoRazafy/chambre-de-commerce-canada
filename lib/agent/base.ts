export type BulleAgent =
  | { type: "moi"; texte: string }
  | { type: "texte"; texte: string }
  | { type: "proposition"; toolUseId: string; resume: string; etat?: "confirmee" | "annulee" }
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
    .map((t, i) => ({ t, gras: i % 2 === 1 }))
    .filter((s) => s.t);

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
