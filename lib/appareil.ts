import "server-only";

import { randomBytes } from "node:crypto";
import { prismaSysteme } from "@/lib/db";

/** Un compte d'équipe, un appareil : coupé pour le moment, un même compte peut être ouvert sur plusieurs appareils à la fois ; remettre à true pour le rétablir */
const UN_APPAREIL_PAR_COMPTE = false;

export const unAppareilParCompte = () => UN_APPAREIL_PAR_COMPTE;

/**
 * Lie la connexion d'un compte d'équipe à un nouvel appareil : l'identifiant remplace celui
 * de la connexion précédente, qui ne vaut plus rien, et les notifications push des anciens
 * appareils sont coupées (l'appareil connecté se réabonne en ouvrant l'espace).
 * Un membre n'est pas concerné (null).
 */
export async function lierAppareil(userId: string): Promise<string | null> {
  const appareil = randomBytes(12).toString("base64url");
  const [{ count }] = await prismaSysteme.$transaction([
    prismaSysteme.user.updateMany({
      where: { id: userId, role: "admin" },
      data: { sessionActive: appareil },
    }),
    prismaSysteme.abonnementPush.deleteMany({
      where: { userId, user: { role: "admin" } },
    }),
  ]);
  return count ? appareil : null;
}
