import "server-only";

import type Anthropic from "@anthropic-ai/sdk";
import { randomUUID } from "node:crypto";

type Message = Anthropic.Beta.BetaMessageParam;
type Bloc = Anthropic.Beta.BetaContentBlockParam;
type Outil = Anthropic.Beta.BetaTool;
/** Gemini renvoie une signature avec chaque appel d’outil : elle doit lui être rendue au tour suivant. */
type AppelSigne = Anthropic.Beta.BetaToolUseBlockParam & { signature?: string };

export type ReponseIA = { content: Bloc[]; stop_reason: string | null };

type Partie = {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; response: Record<string, unknown> };
};
type Contenu = { role: "user" | "model"; parts: Partie[] };
export type ReponseGemini = {
  candidates?: { content?: { parts?: Partie[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
};

export const MODELE_GEMINI = "gemini-flash-lite-latest";
const API = "https://generativelanguage.googleapis.com/v1beta/models";
const REFUS = new Set(["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII"]);
const INCOMPRIS = "Je n’ai pas compris : reformulez la demande.";

export class ErreurIA extends Error {
  constructor(
    readonly genre: "cle" | "quota" | "autre",
    message: string,
  ) {
    super(message);
  }
}

/** Conversation au format Claude (gardée par le navigateur) → contenus Gemini. */
export function versGemini(messages: Message[]): Contenu[] {
  const noms = new Map<string, string>();
  const contenus: Contenu[] = [];
  for (const m of messages) {
    const blocs: Bloc[] = typeof m.content === "string" ? [{ type: "text", text: m.content }] : (m.content ?? []);
    const parts: Partie[] = [];
    for (const b of blocs) {
      if (b.type === "text" && b.text) parts.push({ text: b.text });
      else if (b.type === "tool_use") {
        noms.set(b.id, b.name);
        const { signature } = b as AppelSigne;
        parts.push({ functionCall: { name: b.name, args: (b.input ?? {}) as Record<string, unknown> }, ...(signature ? { thoughtSignature: signature } : {}) });
      } else if (b.type === "tool_result") {
        const texte = typeof b.content === "string" ? b.content : (b.content ?? []).flatMap((c) => (c.type === "text" ? [c.text] : [])).join("\n");
        parts.push({ functionResponse: { name: noms.get(b.tool_use_id) ?? "outil", response: b.is_error ? { erreur: texte } : { resultat: texte } } });
      }
    }
    if (parts.length) contenus.push({ role: m.role === "assistant" ? "model" : "user", parts });
  }
  return contenus;
}

/** Réponse Gemini → blocs au format Claude ; un seul appel d’outil à la fois. */
export function depuisGemini(r: ReponseGemini): ReponseIA {
  const candidat = r.candidates?.[0];
  const parts = (candidat?.content?.parts ?? []).filter((p) => !p.thought);
  const texte = parts
    .flatMap((p) => (p.text ? [p.text] : []))
    .join("")
    .trim();
  const content: Bloc[] = texte ? [{ type: "text", text: texte }] : [];
  const partie = parts.find((p) => p.functionCall);
  if (partie?.functionCall) {
    const { id, name, args } = partie.functionCall;
    const appel: AppelSigne = { type: "tool_use", id: id || `appel_${randomUUID()}`, name, input: args ?? {} };
    if (partie.thoughtSignature) appel.signature = partie.thoughtSignature;
    return { content: [...content, appel], stop_reason: "tool_use" };
  }
  if (r.promptFeedback?.blockReason || REFUS.has(candidat?.finishReason ?? "")) return { content, stop_reason: "refusal" };
  return { content: content.length ? content : [{ type: "text", text: INCOMPRIS }], stop_reason: "end_turn" };
}

export async function appelerGemini(cle: string, { system, outils, messages }: { system: string; outils: Outil[]; messages: Message[] }): Promise<ReponseIA> {
  const modele = process.env.GEMINI_MODEL?.trim() || MODELE_GEMINI;
  let reponse: Response;
  try {
    reponse = await fetch(`${API}/${modele}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": cle },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: versGemini(messages),
        ...(outils.length
          ? {
              tools: [{ functionDeclarations: outils.map((o) => ({ name: o.name, description: o.description, parametersJsonSchema: o.input_schema })) }],
              toolConfig: { functionCallingConfig: { mode: "AUTO" } },
            }
          : {}),
        generationConfig: { maxOutputTokens: 16000 },
      }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch (e) {
    throw new ErreurIA("autre", `Gemini injoignable : ${e instanceof Error ? e.message : e}`);
  }
  const corps = (await reponse.json().catch(() => null)) as (ReponseGemini & { error?: { message?: string; details?: { reason?: string }[] } }) | null;
  if (!reponse.ok) {
    const cleRefusee = reponse.status === 401 || reponse.status === 403 || Boolean(corps?.error?.details?.some((d) => d.reason === "API_KEY_INVALID"));
    throw new ErreurIA(reponse.status === 429 ? "quota" : cleRefusee ? "cle" : "autre", `Gemini ${reponse.status} : ${corps?.error?.message ?? "sans détail"}`);
  }
  return depuisGemini(corps ?? {});
}
