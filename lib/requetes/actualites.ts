import "server-only";
import { prisma } from "@/lib/db";
import { NEWS_CAT_LABEL, toISODate } from "@/lib/enums";
import type { Comment, NewsCategory, NewsItem } from "@/lib/types";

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

function newsInclude(userId?: string) {
  return {
    commentaires: commentairesInclude(userId),
    _count: { select: { jaimes: true } },
    jaimes: { where: { userId: userId ?? "" }, select: { id: true } },
    member: { select: { id: true, nom: true, logo: true } },
  };
}

type NewsRow = Awaited<
  ReturnType<
    typeof prisma.news.findMany<{ include: ReturnType<typeof newsInclude> }>
  >
>[number];

function versNews(n: NewsRow, userId?: string): NewsItem {
  return {
    id: n.id,
    titre: n.titre,
    date: toISODate(n.date),
    cat: NEWS_CAT_LABEL[n.cat],
    media: {
      type: n.mediaType,
      theme: n.mediaTheme,
      duration: n.mediaDuration ?? undefined,
    },
    extrait: n.extrait,
    corps: n.corps,
    public: n.public,
    images: n.images,
    auteur: n.member
      ? {
          membreId: n.member.id,
          membre: n.member.nom,
          logo: n.member.logo,
          personne: n.auteurNom,
        }
      : null,
    libre: n.libre,
    commentaires: versCommentaires(n.commentaires, userId),
    jaimes: n._count.jaimes,
    jaimeParMoi: n.jaimes.length > 0,
  };
}

export async function getNews(userId?: string): Promise<NewsItem[]> {
  const rows = await prisma.news.findMany({
    include: newsInclude(userId),
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  return rows.map((n) => versNews(n, userId));
}

export async function getNewsItem(
  id: string,
  userId?: string,
): Promise<NewsItem | null> {
  const n = await prisma.news.findUnique({
    where: { id },
    include: newsInclude(userId),
  });
  return n ? versNews(n, userId) : null;
}

export interface ActualitePublique {
  id: string;
  titre: string;
  date: string;
  cat: NewsCategory;
  extrait: string;
  corps: string;
  images: string[];
  auteur: string | null;
  libre: boolean;
}

function versActualitePublique(n: {
  id: string;
  titre: string;
  date: Date;
  cat: keyof typeof NEWS_CAT_LABEL;
  extrait: string;
  corps: string;
  images: string[];
  libre: boolean;
  member: { nom: string } | null;
}): ActualitePublique {
  return {
    id: n.id,
    titre: n.titre,
    date: toISODate(n.date),
    cat: NEWS_CAT_LABEL[n.cat],
    extrait: n.extrait,
    corps: n.corps,
    images: n.images,
    auteur: n.member?.nom ?? null,
    libre: n.libre,
  };
}

const CHAMPS_ACTUALITE_PUBLIQUE = {
  id: true,
  titre: true,
  date: true,
  cat: true,
  extrait: true,
  corps: true,
  images: true,
  libre: true,
  member: { select: { nom: true } },
} as const;

export async function getActualitesPubliques(
  n = 3,
): Promise<ActualitePublique[]> {
  const rows = await prisma.news.findMany({
    where: { public: true },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: n,
    select: CHAMPS_ACTUALITE_PUBLIQUE,
  });
  return rows.map(versActualitePublique);
}

export async function getActualitePublique(
  id: string,
): Promise<ActualitePublique | null> {
  const n = await prisma.news.findFirst({
    where: { id, public: true },
    select: CHAMPS_ACTUALITE_PUBLIQUE,
  });
  return n ? versActualitePublique(n) : null;
}

export async function aDesActualitesPubliques(): Promise<boolean> {
  return (await prisma.news.count({ where: { public: true } })) > 0;
}
