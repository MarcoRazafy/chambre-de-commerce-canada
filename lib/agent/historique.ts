import "server-only";

import { lireEtatConversation, type ConversationResumee, type EtatConversation } from "@/lib/agent/base";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

const LISTE_MAX = 60;

/** Les conversations de la personne connectée, la plus récente d’abord. Jamais celles des autres. */
export async function listerConversationsAgent(): Promise<ConversationResumee[]> {
  const user = await getCurrentUser("admin");
  if (user.visiteGM) return [];
  const lignes = await prisma.conversationAgent.findMany({
    where: { userId: user.id },
    orderBy: { majLe: "desc" },
    take: LISTE_MAX,
    select: { id: true, titre: true, majLe: true },
  });
  return lignes.map((l) => ({ id: l.id, titre: l.titre, majLe: l.majLe.toISOString() }));
}

export async function ouvrirConversationAgent(id: string): Promise<EtatConversation | null> {
  const user = await getCurrentUser("admin");
  if (user.visiteGM || typeof id !== "string") return null;
  const ligne = await prisma.conversationAgent.findFirst({ where: { id, userId: user.id }, select: { etat: true } });
  return ligne ? lireEtatConversation(ligne.etat) : null;
}
