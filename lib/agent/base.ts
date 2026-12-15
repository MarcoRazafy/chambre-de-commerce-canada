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
