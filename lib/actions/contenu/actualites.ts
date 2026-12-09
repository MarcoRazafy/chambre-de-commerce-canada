"use server";

import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { jourBase, jourSaisi } from "@/lib/format";
import { exigerEquipe } from "@/lib/autorisations";
import { getCurrentUser } from "@/lib/session";
import { ImageRefusee, enregistrerImage } from "@/lib/uploads";
import { fichiersRecus } from "@/lib/televersements";
import type { NewsCategory, Space } from "@/lib/types";
import { after } from "next/server";
import { minutes, tentative } from "@/lib/limite";
import { notifierEquipe, notifierTousLesMembres } from "@/lib/push";
import { actionsFermees, MESSAGE_LECTURE_SEULE, retardLectureSeule } from "@/lib/membership";
import { extraitDePublication, LONGUEUR_PUBLICATION, PHOTOS_PAR_PUBLICATION, textePublication, titreDePublication, type EtatPublication } from "@/lib/publications";
import { getMember } from "@/lib/requetes/membres";
import { journal, revalideTout, texte } from "@/lib/actions/contenu/commun";

function cheminRetour(fd: FormData, defaut: string): string {
  const r = texte(fd, "retour");
  return r.startsWith("/") && !r.startsWith("//") ? r : defaut;
}

const NEWS_CAT_DB: Record<
  NewsCategory,
  "programmation" | "evenement_passe" | "vie_de_la_chambre" | "formation"
> = {
  Programmation: "programmation",
  "Événement passé": "evenement_passe",
  "Vie de la chambre": "vie_de_la_chambre",
  Formation: "formation",
};

class PhotosRefusees extends Error {}

async function lirePhotos(
  formData: FormData,
  actuelles: string[],
): Promise<string[]> {
  const fichiers = await fichiersRecus(formData.getAll("images"));
  let ordre: unknown;
  try {
    ordre = JSON.parse(texte(formData, "ordre") || "null") ?? [
      ...actuelles.map((u) => `e:${u}`),
      ...fichiers.map((_, i) => `n:${i}`),
    ];
  } catch {
    throw new PhotosRefusees("L’ordre des photos est illisible.");
  }
  if (!Array.isArray(ordre) || ordre.some((j) => typeof j !== "string")) {
    throw new PhotosRefusees("L’ordre des photos est illisible.");
  }
  if (ordre.length > PHOTOS_PAR_PUBLICATION) {
    throw new PhotosRefusees(
      `${PHOTOS_PAR_PUBLICATION} photos au plus par publication.`,
    );
  }

  const envoyees: (string | null)[] = [];
  try {
    for (const f of fichiers) {
      envoyees.push(
        await enregistrerImage(f, { prefixe: "actualite", largeur: 1600 }),
      );
    }
  } catch (e) {
    if (e instanceof ImageRefusee) throw new PhotosRefusees(e.message);
    throw e;
  }

  const annoncees = (ordre as string[]).filter((j) => j.startsWith("n:"));
  if (annoncees.length > fichiers.length) {
    throw new PhotosRefusees("Vos photos ne sont plus disponibles.");
  }

  return (ordre as string[])
    .map((jeton) =>
      jeton.startsWith("e:")
        ? actuelles.includes(jeton.slice(2))
          ? jeton.slice(2)
          : null
        : jeton.startsWith("n:")
          ? (envoyees[Number(jeton.slice(2))] ?? null)
          : null,
    )
    .filter((u): u is string => Boolean(u));
}

async function photosDeLActualite(
  formData: FormData,
  actuelles: string[],
  retour: string,
): Promise<string[]> {
  try {
    return await lirePhotos(formData, actuelles);
  } catch (e) {
    if (e instanceof PhotosRefusees) redirectWithErreur(retour, e.message);
    throw e;
  }
}

export async function enregistrerActualite(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "newsId");
  const retour = id
    ? `/admin/actualites/${id}/modifier`
    : "/admin/actualites/nouvelle";

  const titre = texte(formData, "titre");
  const extrait = texte(formData, "extrait");
  const corps = texte(formData, "corps");
  const avant = id
    ? await prisma.news.findUnique({
        where: { id },
        select: {
          images: true,
          libre: true,
          titre: true,
          extrait: true,
          member: { select: { nom: true } },
        },
      })
    : null;
  if (!titre || (!avant?.libre && (!extrait || !corps))) {
    redirectWithErreur(retour, "Titre, résumé et texte sont obligatoires.");
  }

  const cat = NEWS_CAT_DB[texte(formData, "cat") as NewsCategory];
  if (!cat) redirectWithErreur(retour, "Catégorie inconnue.");

  const jour = texte(formData, "date");
  const date = jourBase(jourSaisi(jour) ?? undefined);

  const images = await photosDeLActualite(
    formData,
    avant?.images ?? [],
    retour,
  );
  if (!corps && !images.length) {
    redirectWithErreur(retour, "Il faut un texte, ou au moins une photo.");
  }

  const resteLibre =
    Boolean(avant?.libre) &&
    titre === avant?.titre &&
    extrait === avant?.extrait;

  const estPublique = texte(formData, "diffusion") === "public";
  const data = {
    titre: resteLibre
      ? titreDePublication(corps, avant?.member?.nom ?? "un membre")
      : titre,
    extrait: resteLibre ? extraitDePublication(corps) : extrait,
    corps,
    cat,
    date,
    images,
    public: estPublique,
    libre: resteLibre,
  };
  const n = id
    ? await prisma.news.update({ where: { id }, data })
    : await prisma.news.create({
        data: {
          ...data,
          mediaType: "image",
          mediaTheme: Math.random() > 0.5 ? "navy" : "green",
        },
      });

  await journal(
    id ? "actualite_modifiee" : "actualite_publiee",
    "News",
    n.id,
    `« ${n.titre} » · ${n.public ? "plateforme et page publique" : "plateforme uniquement"}`,
  );
  if (!id) {
    after(() =>
      notifierTousLesMembres({
        titre: "Nouvelle actualité",
        corps: n.titre,
        url: `/membre/actualites/${n.id}`,
      }),
    );
  }
  revalideTout();
  redirectWithFlash(
    `/admin/actualites/${n.id}`,
    id
      ? "Actualité mise à jour"
      : n.public
        ? "Actualité publiée sur la plateforme et la page publique"
        : "Actualité publiée sur la plateforme",
  );
}

const PUBLICATIONS_PAR_HEURE = 5;

export async function publierPublication(
  _avant: EtatPublication,
  formData: FormData,
): Promise<EtatPublication> {
  const refus = (erreur: string, photosPerdues = false): EtatPublication => ({
    etape: "erreur",
    erreur,
    photosPerdues,
  });

  const user = await getCurrentUser("membre");
  if (!user.memberId) {
    return refus("Aucune entreprise n’est rattachée à ce compte.");
  }
  const memberId = user.memberId;
  const membre = await getMember(memberId);
  if (!membre) return refus("Entreprise introuvable.");
  if (actionsFermees(membre)) {
    return refus(retardLectureSeule(membre) ? MESSAGE_LECTURE_SEULE : "Publier est réservé aux membres à jour de cotisation.");
  }

  const corps = textePublication(formData.get("texte"));
  const avecPhotos = formData
    .getAll("images")
    .some((v) => (typeof v === "string" ? v.trim() !== "" : v.size > 0));
  if (!corps && !avecPhotos) {
    return refus("Écrivez quelques mots, ou ajoutez une photo.");
  }

  const attente = tentative(
    `actualite:${memberId}`,
    PUBLICATIONS_PAR_HEURE,
    60 * 60 * 1000,
  );
  if (attente) {
    return refus(
      `Trop de publications à la suite. Réessayez dans ${minutes(attente)} minute${minutes(attente) > 1 ? "s" : ""}.`,
    );
  }

  let images: string[];
  try {
    images = await lirePhotos(formData, []);
  } catch (e) {
    if (e instanceof PhotosRefusees) return refus(e.message, true);
    throw e;
  }
  if (!corps && !images.length) {
    return refus("Écrivez quelques mots, ou ajoutez une photo.", true);
  }

  const n = await prisma.news.create({
    data: {
      titre: titreDePublication(corps, membre.nom),
      extrait: extraitDePublication(corps),
      corps,
      cat: "vie_de_la_chambre",
      date: jourBase(),
      images,
      public: false,
      libre: true,
      mediaType: "image",
      mediaTheme: Math.random() > 0.5 ? "navy" : "green",
      memberId,
      auteurNom: user.nom,
    },
  });

  await prisma.auditLog.create({
    data: {
      action: "actualite_publiee",
      entite: "News",
      entiteId: n.id,
      acteur: user.nom,
      detail: `« ${n.titre} » · publiée par ${membre.nom} · ${n.public ? "plateforme et page publique" : "plateforme uniquement"}`,
    },
  });
  after(() =>
    notifierEquipe({
      titre: "Publication d’un membre",
      corps: `${membre.nom} · ${n.titre}`,
      url: `/admin/actualites/${n.id}`,
    }),
  );

  revalideTout();
  return { etape: "publiee", id: n.id };
}

async function maPublication(id: string) {
  const user = await getCurrentUser("membre");
  if (!user.memberId || !id) return null;
  const membre = await getMember(user.memberId);
  if (!membre || actionsFermees(membre)) return null;
  const n = await prisma.news.findFirst({
    where: { id, memberId: user.memberId },
    select: {
      id: true,
      titre: true,
      corps: true,
      images: true,
      libre: true,
      public: true,
    },
  });
  return n ? { user, membre, n } : null;
}

export async function modifierPublication(
  _avant: EtatPublication,
  formData: FormData,
): Promise<EtatPublication> {
  const refus = (erreur: string, photosPerdues = false): EtatPublication => ({
    etape: "erreur",
    erreur,
    photosPerdues,
  });
  const acces = await maPublication(texte(formData, "newsId"));
  if (!acces) return refus("Cette publication n’est pas la vôtre.");
  const { user, membre, n } = acces;

  const corps = textePublication(
    formData.get("texte"),
    Math.max(LONGUEUR_PUBLICATION, Array.from(n.corps).length),
  );
  let images: string[];
  try {
    images = await lirePhotos(formData, n.images);
  } catch (e) {
    if (e instanceof PhotosRefusees) return refus(e.message, true);
    throw e;
  }
  if (!corps && !images.length) {
    return refus("Écrivez quelques mots, ou gardez une photo.", true);
  }

  const maj = await prisma.news.update({
    where: { id: n.id },
    data: {
      corps,
      images,
      public: false,
      ...(n.libre
        ? {
            titre: titreDePublication(corps, membre.nom),
            extrait: extraitDePublication(corps),
          }
        : {}),
    },
  });
  await prisma.auditLog.create({
    data: {
      action: "actualite_modifiee",
      entite: "News",
      entiteId: maj.id,
      acteur: user.nom,
      detail: `« ${maj.titre} » · modifiée par ${membre.nom} · ${n.public ? "retirée de la page publique" : "plateforme uniquement"}`,
    },
  });
  if (n.public) {
    after(() =>
      notifierEquipe({
        titre: "Publication modifiée par son auteur",
        corps: `${membre.nom} · ${maj.titre} — retirée de la page publique, à rediffuser après relecture.`,
        url: `/admin/actualites/${maj.id}`,
      }),
    );
  }
  revalideTout();
  return { etape: "publiee", id: maj.id };
}

export async function supprimerMaPublication(formData: FormData) {
  const acces = await maPublication(texte(formData, "newsId"));
  if (!acces) {
    redirectWithErreur(
      "/membre/actualites",
      "Cette publication n’est pas la vôtre.",
    );
  }
  const { user, membre, n } = acces;
  await prisma.auditLog.create({
    data: {
      action: "actualite_supprimee",
      entite: "News",
      entiteId: n.id,
      acteur: user.nom,
      detail: `« ${n.titre} » · retirée par ${membre.nom}.`,
    },
  });
  await prisma.news.delete({ where: { id: n.id } });
  revalideTout();
  redirectWithFlash("/membre/actualites", "Publication supprimée");
}

export async function deleteNews(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "newsId");
  const n = await prisma.news.findUnique({
    where: { id },
    select: { titre: true, _count: { select: { commentaires: true } } },
  });
  if (!n) redirectWithErreur("/admin/actualites", "Actualité introuvable.");

  await journal(
    "actualite_supprimee",
    "News",
    id,
    `« ${n.titre} » et ses ${n._count.commentaires} commentaire${n._count.commentaires > 1 ? "s" : ""}.`,
  );
  await prisma.news.delete({ where: { id } });
  revalideTout();
  redirectWithFlash("/admin/actualites", "Actualité supprimée");
}

export async function supprimerCommentaire(formData: FormData) {
  const id = texte(formData, "commentId");
  const space = (texte(formData, "space") || "admin") as Space;
  const retour = cheminRetour(formData, `/${space}/actualites`);

  const user = await getCurrentUser(space);
  const c = await prisma.comment.findUnique({ where: { id } });
  if (!c) redirectWithErreur(retour, "Commentaire introuvable.");

  const auteur = c.userId === user.id;
  if (!auteur && space !== "admin") {
    redirectWithErreur(
      retour,
      "Vous ne pouvez supprimer que vos commentaires.",
    );
  }

  if (!auteur) {
    const extrait =
      c.texte.length > 120 ? `${c.texte.slice(0, 117)}…` : c.texte;
    await journal(
      "commentaire_supprime",
      c.newsId ? "News" : "Resource",
      c.newsId ?? c.resourceId ?? id,
      `${c.auteur} (${c.entreprise}) : « ${extrait} »`,
    );
  }
  await prisma.comment.delete({ where: { id } });
  revalideTout();
}

export async function basculerJaime(formData: FormData) {
  const newsId = texte(formData, "newsId");
  const space = (texte(formData, "space") || "membre") as Space;
  const user = await getCurrentUser(space);

  const existant = await prisma.newsLike.findUnique({
    where: { newsId_userId: { newsId, userId: user.id } },
  });

  if (existant) {
    await prisma.newsLike.deleteMany({ where: { id: existant.id } });
  } else {
    try {
      await prisma.newsLike.create({ data: { newsId, userId: user.id } });
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e;
    }
  }

  revalideTout();
}

export async function postComment(formData: FormData) {
  const texteCommentaire = texte(formData, "texte");
  const space = (texte(formData, "space") || "membre") as Space;
  const retour = cheminRetour(formData, `/${space}/actualites`);

  if (!texteCommentaire) {
    redirectWithErreur(retour, "Le commentaire est vide.");
  }

  const user = await getCurrentUser(space);
  const entreprise = user.memberId
    ? ((
        await prisma.member.findUnique({
          where: { id: user.memberId },
          select: { nom: true },
        })
      )?.nom ?? "—")
    : "Équipe de la Chambre";

  await prisma.comment.create({
    data: {
      auteur: user.nom,
      entreprise,
      texte: texteCommentaire,
      date: jourBase(),
      newsId: texte(formData, "newsId") || null,
      resourceId: texte(formData, "resourceId") || null,
      userId: user.id,
    },
  });

  revalideTout();
}

export async function modifierCommentaire(formData: FormData) {
  const id = texte(formData, "commentId");
  const space = (texte(formData, "space") || "membre") as Space;
  const retour = cheminRetour(formData, `/${space}/actualites`);
  const nouveau = texte(formData, "texte");

  const user = await getCurrentUser(space);
  const c = await prisma.comment.findUnique({
    where: { id },
    select: { userId: true, texte: true },
  });
  if (!c || c.userId !== user.id) {
    redirectWithErreur(retour, "Vous ne pouvez modifier que vos commentaires.");
  }
  if (!nouveau) redirectWithErreur(retour, "Le commentaire est vide.");
  if (nouveau === c.texte) return;

  await prisma.comment.update({
    where: { id },
    data: { texte: nouveau, modifieLe: new Date() },
  });
  revalideTout();
}

export async function basculerJaimeCommentaire(formData: FormData) {
  const commentId = texte(formData, "commentId");
  const space = (texte(formData, "space") || "membre") as Space;
  const user = await getCurrentUser(space);

  const existant = await prisma.commentLike.findUnique({
    where: { commentId_userId: { commentId, userId: user.id } },
  });
  if (existant) {
    await prisma.commentLike.deleteMany({ where: { id: existant.id } });
  } else {
    try {
      await prisma.commentLike.create({
        data: { commentId, userId: user.id },
      });
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e;
    }
  }
  revalideTout();
}
