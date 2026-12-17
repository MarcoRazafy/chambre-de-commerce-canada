"use server";

import { lireEtatConversation, titreConversation, type ConversationResumee } from "@/lib/agent/base";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { getCurrentUser } from "@/lib/session";

const POIDS_MAX = 1_500_000;

/** Garde la conversation (nouvelle, ou la sienne déjà gardée) et rend son identifiant. */
export async function garderConversationAgent(id: string | null, brut: unknown): Promise<ConversationResumee | null> {
  const user = await getCurrentUser("admin");
  if (user.visiteGM) return null;
  const etat = lireEtatConversation(brut);
  const titre = etat ? titreConversation(etat.fil) : null;
  if (!etat || !titre) return null;
  const json = JSON.stringify(etat);
  if (json.length > POIDS_MAX) return null;
  const donnees = { titre, etat: JSON.parse(json) as Prisma.InputJsonValue, majLe: new Date() };

  if (typeof id === "string" && id) {
    const { count } = await prisma.conversationAgent.updateMany({ where: { id, userId: user.id }, data: donnees });
    if (count) return { id, titre, majLe: donnees.majLe.toISOString() };
  }
  const creee = await prisma.conversationAgent.create({ data: { ...donnees, userId: user.id }, select: { id: true } });
  return { id: creee.id, titre, majLe: donnees.majLe.toISOString() };
}
