import "server-only";

import { actionsFermees, MESSAGE_LECTURE_SEULE, retardLectureSeule } from "@/lib/membership";
import { getMember } from "@/lib/requetes/membres";

/** Raison du refus quand le membre ne peut pas agir (lecture seule, accès bloqué, adhésion en attente), sinon null */
export async function refusAction(
  memberId: string | null | undefined,
  sinon = "Réservé aux membres à jour de cotisation.",
): Promise<string | null> {
  const m = memberId ? await getMember(memberId) : null;
  if (!actionsFermees(m)) return null;
  return retardLectureSeule(m) ? MESSAGE_LECTURE_SEULE : sinon;
}
