import type { NextRequest } from "next/server";
import { listerConversationsAgent, ouvrirConversationAgent } from "@/lib/agent/historique";

const SANS_CACHE = { "Cache-Control": "no-store" };

/**
 * L’historique de l’assistant, en lecture seulement : la liste, ou une conversation avec « ?id= ».
 * Une simple lecture, pour qu’il reste consultable quand l’espace est en lecture seule (les enregistrements y sont refusés).
 */
export async function GET(requete: NextRequest) {
  const id = requete.nextUrl.searchParams.get("id");
  if (id) return Response.json({ conversation: await ouvrirConversationAgent(id) }, { headers: SANS_CACHE });
  return Response.json({ conversations: await listerConversationsAgent() }, { headers: SANS_CACHE });
}
