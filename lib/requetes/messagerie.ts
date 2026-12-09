import "server-only";
import { initialesDe, LOGO_EQUIPE } from "@/lib/avatars";
import { visiteurDuFil } from "@/lib/support-visiteur";
import { prisma } from "@/lib/db";
import { heureRelative } from "@/lib/enums";
import type { MessageThread } from "@/lib/types";

const PERSONNE_FIL = {
  id: true,
  nom: true,
  fonction: true,
  email: true,
  tel: true,
  photo: true,
  role: true,
  member: { select: { id: true, nom: true, siteweb: true } },
} as const;

export const EQUIPE = "Équipe de la Chambre";

export async function getThreads(user: {
  id: string;
  role: string;
}): Promise<MessageThread[]> {
  const rows = await prisma.messageThread.findMany({
    where: { participants: { some: { userId: user.id } } },
    include: {
      participants: {
        orderBy: { ajouteLe: "asc" },
        include: { user: { select: PERSONNE_FIL } },
      },
      messages: {
        orderBy: { sentAt: "asc" },
        include: { piecesJointes: { orderBy: { createdAt: "asc" } } },
      },
    },
  });

  const cote = user.role === "admin" ? "equipe" : "membre";

  const fils = rows.map((t): MessageThread => {
    const moi = t.participants.find((p) => p.userId === user.id);
    const autres = t.participants
      .filter((p) => p.userId !== user.id)
      .map((p) => p.user);

    const entrepriseDe = (u: (typeof autres)[number]) =>
      u.member?.nom ?? (u.role === "admin" ? EQUIPE : "");

    let entete: Pick<
      MessageThread,
      "nom" | "sousTitre" | "avatar" | "membre" | "contact"
    >;
    if (t.type === "groupe") {
      entete = {
        nom: t.nom ?? "Groupe",
        sousTitre: `${t.participants.length} participant${t.participants.length > 1 ? "s" : ""}`,
        avatar: t.avatar,
        membre: null,
        contact: null,
      };
    } else if (t.equipe && cote === "membre") {
      entete = {
        nom: t.nom ?? EQUIPE,
        sousTitre: "Support membres",
        avatar: LOGO_EQUIPE,
        membre: null,
        contact: null,
      };
    } else if (visiteurDuFil(t.visiteur)) {
      const v = visiteurDuFil(t.visiteur)!;
      entete = {
        nom: v.nom,
        sousTitre: ["Visiteur du site", v.email, v.telephone]
          .filter(Boolean)
          .join(" · "),
        avatar: null,
        membre: null,
        contact: null,
      };
    } else {
      const enFace = t.equipe
        ? (autres.find((u) => u.role !== "admin") ?? autres[0])
        : autres[0];
      entete = enFace
        ? {
            nom: enFace.nom,
            sousTitre: [
              t.equipe ? "Assistance" : null,
              entrepriseDe(enFace),
              t.equipe ? null : enFace.fonction,
            ]
              .filter(Boolean)
              .join(" · "),
            avatar: enFace.photo,
            membre: enFace.member,
            contact: {
              id: enFace.id,
              nom: enFace.nom,
              fonction: enFace.fonction,
              email: enFace.email,
              tel: enFace.tel,
              photo: enFace.photo,
            },
          }
        : {
            nom: "Conversation",
            sousTitre: "",
            avatar: null,
            membre: null,
            contact: null,
          };
    }

    return {
      id: t.id,
      type: t.type,
      equipe: t.equipe,
      ...entete,
      init: initialesDe(entete.nom),
      participants: t.participants.map(({ user: u }) => ({
        id: u.id,
        nom: u.nom,
        fonction: u.fonction,
        entreprise: entrepriseDe(u),
        photo: u.photo,
      })),
      unread: t.messages.filter(
        (m) =>
          !m.supprimeLe &&
          m.userId !== user.id &&
          (!moi?.luLe || m.sentAt > moi.luLe),
      ).length,
      messages: t.messages.map((m) => ({
        id: m.id,
        de: m.auteur,
        moi: m.userId === user.id,
        equipe:
          t.participants.find((p) => p.userId === m.userId)?.user.role ===
          "admin",
        texte: m.supprimeLe ? "" : m.texte,
        heure: heureRelative(m.sentAt),
        envoyeLe: m.sentAt.toISOString(),
        modifie: Boolean(m.modifieLe),
        supprime: Boolean(m.supprimeLe),
        transfere: m.transfere,
        pieces: m.piecesJointes.map((p) => ({
          id: p.id,
          nom: p.nom,
          type: p.type,
          taille: p.taille,
        })),
      })),
    };
  });

  const activite = (t: MessageThread) =>
    t.messages.at(-1)?.envoyeLe ??
    rows.find((r) => r.id === t.id)!.createdAt.toISOString();
  return fils.sort((a, b) => activite(b).localeCompare(activite(a)));
}

export async function getUnreadTotal(userId: string): Promise<number> {
  const [{ n }] = await prisma.$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n
    FROM messages m
    JOIN participants_fils p
      ON p."threadId" = m."threadId" AND p."userId" = ${userId}
    WHERE m."supprimeLe" IS NULL
      AND m."userId" IS DISTINCT FROM ${userId}
      AND (p."luLe" IS NULL OR m."sentAt" > p."luLe")`;
  return n;
}
