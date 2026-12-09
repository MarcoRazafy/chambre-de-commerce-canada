import "server-only";

import { toISODate } from "@/lib/enums";
import type { Comment } from "@/lib/types";

export function commentairesInclude(userId?: string) {
  return {
    orderBy: { createdAt: "asc" as const },
    include: {
      _count: { select: { jaimes: true } },
      jaimes: { where: { userId: userId ?? "" }, select: { id: true } },
    },
  };
}

type CommentRow = {
  id: string;
  auteur: string;
  entreprise: string;
  texte: string;
  date: Date;
  userId: string | null;
  modifieLe: Date | null;
  _count: { jaimes: number };
  jaimes: { id: string }[];
};

export const versCommentaires = (cs: CommentRow[], userId?: string): Comment[] =>
  cs.map((c) => ({
    id: c.id,
    auteur: c.auteur,
    entreprise: c.entreprise,
    texte: c.texte,
    date: toISODate(c.date),
    moi: Boolean(userId) && c.userId === userId,
    modifie: Boolean(c.modifieLe),
    jaimes: c._count.jaimes,
    jaimeParMoi: c.jaimes.length > 0,
  }));
