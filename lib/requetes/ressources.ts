import "server-only";
import { blocsEnregistres, type Bloc } from "@/lib/blocs";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { utilisateurConnecte } from "@/lib/session";
import { RESOURCE_CAT_LABEL, RESOURCE_FMT_LABEL, toISODate } from "@/lib/enums";
import type { DossierRessource, SectionDossier, MaillonDossier, Resource } from "@/lib/types";
import { commentairesInclude, versCommentaires } from "@/lib/requetes/actualites";

export async function dossiersInterdits(
  user: { role: string; memberId: string | null } | null,
): Promise<string[]> {
  if (user?.role === "admin") return [];
  const dossiers = await prisma.dossierRessource.findMany({
    select: { id: true, parentId: true, restreint: true },
  });
  if (!dossiers.some((d) => d.restreint)) return [];

  const ouverts = new Set(
    user?.memberId
      ? (
          await prisma.accesDossier.findMany({
            where: { memberId: user.memberId },
            select: { dossierId: true },
          })
        ).map((a) => a.dossierId)
      : [],
  );
  const enfantsDe = new Map<string, string[]>();
  for (const d of dossiers) {
    if (d.parentId) {
      enfantsDe.set(d.parentId, [...(enfantsDe.get(d.parentId) ?? []), d.id]);
    }
  }
  const interdits = new Set<string>();
  const fermer = (id: string) => {
    if (interdits.has(id)) return;
    interdits.add(id);
    for (const enfant of enfantsDe.get(id) ?? []) fermer(enfant);
  };
  for (const d of dossiers) {
    if (d.restreint && !ouverts.has(d.id)) fermer(d.id);
  }
  return [...interdits];
}

export async function visibiliteRessources(
  user: { role: string; memberId: string | null } | null,
): Promise<Prisma.ResourceWhereInput> {
  const interdits = await dossiersInterdits(user);
  if (!interdits.length) return {};
  return {
    AND: [{ OR: [{ dossierId: null }, { dossierId: { notIn: interdits } }] }],
  };
}

export const ORDRE_RESSOURCES = [
  { ordre: "asc" },
  { date: "desc" },
  { id: "asc" },
] satisfies Prisma.ResourceOrderByWithRelationInput[];

export type TriBibliotheque = "date" | "nom";

export async function getResources(
  type?: "gratuit" | "payant",
  dossierId?: string | null | string[],
  recherche?: string,
  tri?: TriBibliotheque,
): Promise<Resource[]> {
  const q = recherche?.trim();
  const user = await utilisateurConnecte();
  const rows = await prisma.resource.findMany({
    where: {
      ...(await visibiliteRessources(user)),
      ...(type ? { type } : {}),
      ...(dossierId !== undefined && !q
        ? {
            dossierId: Array.isArray(dossierId) ? { in: dossierId } : dossierId,
          }
        : {}),
      ...(q ? { titre: { contains: q, mode: "insensitive" as const } } : {}),
    },
    include: { commentaires: commentairesInclude() },
    orderBy:
      tri === "nom"
        ? [{ titre: "asc" }, { id: "asc" }]
        : tri === "date" || q
          ? [{ date: "desc" }, { id: "asc" }]
          : ORDRE_RESSOURCES,
  });

  const payantes = rows.filter((r) => r.type === "payant").map((r) => r.id);
  const ouverts =
    user && user.role !== "admin" && user.memberId && payantes.length
      ? new Set(
          (
            await prisma.accesRessource.findMany({
              where: { memberId: user.memberId, resourceId: { in: payantes } },
              select: { resourceId: true },
            })
          ).map((a) => a.resourceId),
        )
      : new Set<string>();
  const terminees =
    user && user.role !== "admin" && rows.length
      ? new Set(
          (
            await prisma.lectureRessource.findMany({
              where: {
                userId: user.id,
                resourceId: { in: rows.map((r) => r.id) },
              },
              select: { resourceId: true },
            })
          ).map((l) => l.resourceId),
        )
      : new Set<string>();
  return rows.map((r) => ({
    id: r.id,
    titre: r.titre,
    cat: RESOURCE_CAT_LABEL[r.cat],
    fmt: RESOURCE_FMT_LABEL[r.fmt],
    taille: r.taille,
    date: toISODate(r.date),
    type: r.type,
    prix: r.prix,
    terminee: terminees.has(r.id),
    description: r.description,
    commentaires: versCommentaires(r.commentaires),
    cover: r.cover,
    dossierId: r.dossierId,
    pret:
      r.fmt === "page" ||
      (Boolean(r.fichier) && (r.fmt === "video" || Boolean(r.pages))),
    accessible:
      r.type === "gratuit" || user?.role === "admin" || ouverts.has(r.id),
  }));
}

export async function getRessourceLisible(id: string): Promise<{
  titre: string;
  fmt: "pdf" | "docx" | "video" | "image" | "page";
  taille: string;
  description: string | null;
  blocs: Bloc[];
  dossierId: string | null;
  type: "gratuit" | "payant";
  prix: number;
  terminee: boolean;
} | null> {
  const user = await utilisateurConnecte();
  const r = await prisma.resource.findFirst({
    where: { id, ...(await visibiliteRessources(user)) },
    select: {
      titre: true,
      fmt: true,
      taille: true,
      description: true,
      contenu: true,
      dossierId: true,
      type: true,
      prix: true,
      lectures: user
        ? { where: { userId: user.id }, select: { id: true } }
        : false,
    },
  });
  if (!r) return null;
  const { lectures, contenu, ...reste } = r;
  return {
    ...reste,
    blocs: r.fmt === "page" ? blocsEnregistres(contenu) : [],
    terminee: Boolean(lectures?.length),
  };
}

const CHAMPS_DOSSIER = {
  id: true,
  nom: true,
  parentId: true,
  restreint: true,
  cover: true,
  auteurNom: true,
  auteurRole: true,
  auteurBio: true,
  auteurPhoto: true,
  acces: { select: { memberId: true } },
} as const;

function versDossier(
  d: {
    id: string;
    nom: string;
    parentId: string | null;
    restreint: boolean;
    cover: string | null;
    auteurNom: string | null;
    auteurRole: string | null;
    auteurBio: string | null;
    auteurPhoto: string | null;
    acces: { memberId: string }[];
  },
  compte: { dossiers: number; ressources: number },
  equipe: boolean,
): DossierRessource {
  return {
    id: d.id,
    nom: d.nom,
    parentId: d.parentId,
    dossiers: compte.dossiers,
    ressources: compte.ressources,
    cover: d.cover,
    auteur: d.auteurNom
      ? {
          nom: d.auteurNom,
          role: d.auteurRole,
          bio: d.auteurBio,
          photo: d.auteurPhoto,
        }
      : null,
    restreint: d.restreint,
    acces: equipe ? d.acces.map((a) => a.memberId) : [],
  };
}

export async function getSousDossiers(
  parentId: string | null,
  tri: TriBibliotheque = "nom",
): Promise<DossierRessource[]> {
  return listerDossiers({ parentId }, tri);
}

export async function rechercherDossiers(
  recherche: string,
  tri: TriBibliotheque = "nom",
): Promise<DossierRessource[]> {
  const q = recherche.trim();
  if (!q) return [];
  return listerDossiers({ nom: { contains: q, mode: "insensitive" } }, tri);
}

async function listerDossiers(
  ou: Prisma.DossierRessourceWhereInput,
  tri: TriBibliotheque,
): Promise<DossierRessource[]> {
  const user = await utilisateurConnecte();
  const equipe = user?.role === "admin";
  const interdits = await dossiersInterdits(user);
  const visibles = interdits.length ? { id: { notIn: interdits } } : {};
  const rows = await prisma.dossierRessource.findMany({
    where: { AND: [ou, visibles] },
    orderBy:
      tri === "date"
        ? [{ updatedAt: "desc" }, { nom: "asc" }]
        : [{ nom: "asc" }],
    select: {
      ...CHAMPS_DOSSIER,
      _count: {
        select: { enfants: { where: visibles }, ressources: true },
      },
    },
  });
  return rows.map((d) =>
    versDossier(
      d,
      { dossiers: d._count.enfants, ressources: d._count.ressources },
      equipe,
    ),
  );
}

export async function getSectionsDossier(
  parentId: string,
): Promise<SectionDossier[]> {
  const user = await utilisateurConnecte();
  const equipe = user?.role === "admin";
  const interdits = new Set(await dossiersInterdits(user));
  const tous = (
    await prisma.dossierRessource.findMany({
      orderBy: { nom: "asc" },
      select: CHAMPS_DOSSIER,
    })
  ).filter((d) => !interdits.has(d.id));

  const enfantsDe = new Map<string, typeof tous>();
  for (const d of tous) {
    if (d.parentId) {
      enfantsDe.set(d.parentId, [...(enfantsDe.get(d.parentId) ?? []), d]);
    }
  }
  const ids: string[] = [];
  const collecter = (id: string) => {
    for (const d of enfantsDe.get(id) ?? []) {
      ids.push(d.id);
      collecter(d.id);
    }
  };
  collecter(parentId);
  if (!ids.length) return [];

  const parDossier = new Map<string, Resource[]>();
  for (const r of await getResources(undefined, ids)) {
    if (!r.dossierId) continue;
    parDossier.set(r.dossierId, [...(parDossier.get(r.dossierId) ?? []), r]);
  }

  const construire = (id: string): SectionDossier[] =>
    (enfantsDe.get(id) ?? []).map((d) => {
      const sections = construire(d.id);
      const ressources = parDossier.get(d.id) ?? [];
      return {
        dossier: versDossier(
          d,
          { dossiers: sections.length, ressources: ressources.length },
          equipe,
        ),
        ressources,
        sections,
      };
    });
  return construire(parentId);
}

export async function getDossierOuvert(
  id: string,
): Promise<DossierRessource | null> {
  const user = await utilisateurConnecte();
  const d = await prisma.dossierRessource.findUnique({
    where: { id },
    select: {
      ...CHAMPS_DOSSIER,
      _count: { select: { enfants: true, ressources: true } },
    },
  });
  if (!d) return null;
  return versDossier(
    d,
    { dossiers: d._count.enfants, ressources: d._count.ressources },
    user?.role === "admin",
  );
}

export async function getFilDossier(
  id: string,
): Promise<MaillonDossier[] | null> {
  const fil: MaillonDossier[] = [];
  let courant: string | null = id;

  for (let i = 0; courant && i < 20; i++) {
    const d: { id: string; nom: string; parentId: string | null } | null =
      await prisma.dossierRessource.findUnique({
        where: { id: courant },
        select: { id: true, nom: true, parentId: true },
      });
    if (!d) return fil.length ? fil.reverse() : null;
    fil.push({ id: d.id, nom: d.nom });
    courant = d.parentId;
  }
  const interdits = new Set(
    await dossiersInterdits(await utilisateurConnecte()),
  );
  if (fil.some((m) => interdits.has(m.id))) return null;
  return fil.reverse();
}

export async function getArborescenceDossiers(): Promise<
  { id: string; nom: string; profondeur: number; restreint: boolean }[]
> {
  const tous = await prisma.dossierRessource.findMany({
    orderBy: { nom: "asc" },
    select: { id: true, nom: true, parentId: true, restreint: true },
  });

  const enfantsDe = new Map<string | null, typeof tous>();
  for (const d of tous) {
    const cle = d.parentId;
    enfantsDe.set(cle, [...(enfantsDe.get(cle) ?? []), d]);
  }

  const sortie: {
    id: string;
    nom: string;
    profondeur: number;
    restreint: boolean;
  }[] = [];
  const descendre = (parent: string | null, profondeur: number) => {
    for (const d of enfantsDe.get(parent) ?? []) {
      sortie.push({ id: d.id, nom: d.nom, profondeur, restreint: d.restreint });
      descendre(d.id, profondeur + 1);
    }
  };
  descendre(null, 0);
  return sortie;
}
