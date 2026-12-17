"use server";

import { lireEtatConversation, titreConversation, type ConversationResumee, type EtatConversation } from "@/lib/agent/base";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { getCurrentUser } from "@/lib/session";

const LISTE_MAX = 60;
const POIDS_MAX = 1_500_000;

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
