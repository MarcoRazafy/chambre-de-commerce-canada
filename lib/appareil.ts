import "server-only";

import { randomBytes } from "node:crypto";
import { prismaSysteme } from "@/lib/db";

/**
 * Lie la connexion d'un compte d'équipe à un nouvel appareil : l'identifiant remplace celui
 * de la connexion précédente, qui ne vaut plus rien. Un membre n'est pas concerné (null).
 */
export async function lierAppareil(userId: string): Promise<string | null> {
  const appareil = randomBytes(12).toString("base64url");
  const { count } = await prismaSysteme.user.updateMany({
    where: { id: userId, role: "admin" },
    data: { sessionActive: appareil },
  });
  return count ? appareil : null;
}
