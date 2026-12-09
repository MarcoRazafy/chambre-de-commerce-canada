"use server";

import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { exigerEquipe } from "@/lib/autorisations";
import { ImageRefusee, enregistrerImage } from "@/lib/uploads";
import { journal, revalideTout, texte } from "@/lib/actions/contenu/commun";

const NOM_DOSSIER_MAX = 80;

const PROFONDEUR_MAX = 5;

const retourDossier = (id: string | null) =>
  id ? `/admin/ressources?dossier=${id}` : "/admin/ressources";

async function profondeurDossier(id: string | null): Promise<number> {
  let n = 0;
  let courant = id;
  while (courant && n < 20) {
    const d = await prisma.dossierRessource.findUnique({
      where: { id: courant },
      select: { parentId: true },
    });
    if (!d) break;
    courant = d.parentId;
    n++;
  }
  return n;
}

async function estDansSaDescendance(
  dossier: string,
  candidat: string | null,
): Promise<boolean> {
  let courant = candidat;
  for (let i = 0; courant && i < 20; i++) {
    if (courant === dossier) return true;
    const d = await prisma.dossierRessource.findUnique({
      where: { id: courant },
      select: { parentId: true },
    });
    if (!d) return false;
    courant = d.parentId;
  }
  return false;
}

function accesSaisi(formData: FormData) {
  const restreint = texte(formData, "acces") === "personnalise";
  const membres = restreint
    ? [...new Set(formData.getAll("membre").map(String).filter(Boolean))]
    : [];
  return { restreint, membres };
}

async function synchroniserAccesDossier(
  dossierId: string,
  membreIds: string[],
  ouvertPar: string,
): Promise<number> {
  const valides = (
    await prisma.member.findMany({
      where: { id: { in: membreIds } },
      select: { id: true },
    })
  ).map((m) => m.id);
  await prisma.$transaction([
    prisma.accesDossier.deleteMany({
      where: { dossierId, memberId: { notIn: valides } },
    }),
    prisma.accesDossier.createMany({
      data: valides.map((memberId) => ({ dossierId, memberId, ouvertPar })),
      skipDuplicates: true,
    }),
  ]);
  return valides.length;
}

const ACCES_SANS_ENTREPRISE =
  "Choisissez au moins une entreprise pour un accès personnalisé.";

async function presentationSaisie(formData: FormData) {
  const cover = await enregistrerImage(formData.get("cover"), {
    prefixe: "dossier",
    largeur: 1280,
  });
  const photo = await enregistrerImage(formData.get("auteurPhoto"), {
    prefixe: "auteur",
    largeur: 400,
  });
  const auteurNom = texte(formData, "auteurNom").slice(0, 120) || null;
  return {
    cover,
    retirerCover: texte(formData, "retirerCover") === "1",
    photo,
    retirerPhoto: texte(formData, "retirerAuteurPhoto") === "1",
    auteurNom,
    auteurRole: auteurNom
      ? texte(formData, "auteurRole").slice(0, 160) || null
      : null,
    auteurBio: auteurNom
      ? texte(formData, "auteurBio").slice(0, 800) || null
      : null,
  };
}

export async function creerDossier(formData: FormData) {
  const equipe = await exigerEquipe();
  const parentId = texte(formData, "parent") || null;
  const retour = retourDossier(parentId);

  const nom = texte(formData, "nom");
  const { restreint, membres } = accesSaisi(formData);
  if (!nom) redirectWithErreur(retour, "Donnez un nom au dossier.");
  if (restreint && !membres.length) {
    redirectWithErreur(retour, ACCES_SANS_ENTREPRISE);
  }
  if (nom.length > NOM_DOSSIER_MAX) {
    redirectWithErreur(retour, `Le nom dépasse ${NOM_DOSSIER_MAX} caractères.`);
  }
  if (parentId) {
    const parent = await prisma.dossierRessource.count({
      where: { id: parentId },
    });
    if (!parent)
      redirectWithErreur("/admin/ressources", "Dossier introuvable.");
    if ((await profondeurDossier(parentId)) >= PROFONDEUR_MAX) {
      redirectWithErreur(
        retour,
        `On ne range pas plus loin que ${PROFONDEUR_MAX} niveaux.`,
      );
    }
  }

  let p: Awaited<ReturnType<typeof presentationSaisie>>;
  try {
    p = await presentationSaisie(formData);
  } catch (e) {
    if (e instanceof ImageRefusee) redirectWithErreur(retour, e.message);
    throw e;
  }

  const d = await prisma.dossierRessource.create({
    data: {
      nom,
      parentId,
      restreint,
      cover: p.cover,
      auteurNom: p.auteurNom,
      auteurRole: p.auteurRole,
      auteurBio: p.auteurBio,
      auteurPhoto: p.auteurNom ? p.photo : null,
    },
  });
  if (restreint) {
    const n = await synchroniserAccesDossier(d.id, membres, equipe.nom);
    await journal(
      "dossier_acces",
      "DossierRessource",
      d.id,
      `« ${nom} » · réservé à ${n} entreprise${n > 1 ? "s" : ""}`,
    );
  }
  revalideTout();
  redirectWithFlash(retour, `Dossier « ${nom} » créé`);
}

export async function reglerAccesDossier(formData: FormData) {
  const equipe = await exigerEquipe();
  const id = texte(formData, "dossierId");

  const d = await prisma.dossierRessource.findUnique({
    where: { id },
    select: { nom: true, parentId: true },
  });
  if (!d) redirectWithErreur("/admin/ressources", "Dossier introuvable.");
  const retour = retourDossier(d.parentId);

  const { restreint, membres } = accesSaisi(formData);
  if (restreint && !membres.length) {
    redirectWithErreur(retour, ACCES_SANS_ENTREPRISE);
  }

  await prisma.dossierRessource.update({ where: { id }, data: { restreint } });
  const n = await synchroniserAccesDossier(id, membres, equipe.nom);
  await journal(
    "dossier_acces",
    "DossierRessource",
    id,
    restreint
      ? `« ${d.nom} » · réservé à ${n} entreprise${n > 1 ? "s" : ""}`
      : `« ${d.nom} » · ouvert à tous les membres`,
  );
  revalideTout();
  redirectWithFlash(
    retour,
    restreint
      ? `« ${d.nom} » réservé à ${n} entreprise${n > 1 ? "s" : ""}`
      : `« ${d.nom} » ouvert à tous les membres`,
  );
}

export async function modifierDossier(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "dossierId");
  const nom = texte(formData, "nom");

  const d = await prisma.dossierRessource.findUnique({
    where: { id },
    select: { parentId: true },
  });
  if (!d) redirectWithErreur("/admin/ressources", "Dossier introuvable.");
  const retour = retourDossier(d.parentId);

  if (!nom) redirectWithErreur(retour, "Donnez un nom au dossier.");
  if (nom.length > NOM_DOSSIER_MAX) {
    redirectWithErreur(retour, `Le nom dépasse ${NOM_DOSSIER_MAX} caractères.`);
  }

  let p: Awaited<ReturnType<typeof presentationSaisie>>;
  try {
    p = await presentationSaisie(formData);
  } catch (e) {
    if (e instanceof ImageRefusee) redirectWithErreur(retour, e.message);
    throw e;
  }

  await prisma.dossierRessource.update({
    where: { id },
    data: {
      nom,
      ...(p.cover ? { cover: p.cover } : p.retirerCover ? { cover: null } : {}),
      auteurNom: p.auteurNom,
      auteurRole: p.auteurRole,
      auteurBio: p.auteurBio,
      ...(!p.auteurNom
        ? { auteurPhoto: null }
        : p.photo
          ? { auteurPhoto: p.photo }
          : p.retirerPhoto
            ? { auteurPhoto: null }
            : {}),
    },
  });
  revalideTout();
  redirectWithFlash(retour, `Dossier « ${nom} » mis à jour`);
}

export async function supprimerDossier(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "dossierId");

  const d = await prisma.dossierRessource.findUnique({
    where: { id },
    select: {
      nom: true,
      parentId: true,
      _count: { select: { enfants: true, ressources: true } },
    },
  });
  if (!d) redirectWithErreur("/admin/ressources", "Dossier introuvable.");
  const retour = retourDossier(d.parentId);

  await prisma.$transaction([
    prisma.dossierRessource.updateMany({
      where: { parentId: id },
      data: { parentId: d.parentId },
    }),
    prisma.resource.updateMany({
      where: { dossierId: id },
      data: { dossierId: d.parentId },
    }),
    prisma.dossierRessource.delete({ where: { id } }),
  ]);

  const deplaces = d._count.enfants + d._count.ressources;
  revalideTout();
  redirectWithFlash(
    retour,
    `Dossier « ${d.nom} » supprimé${deplaces ? ` · ${deplaces} élément${deplaces > 1 ? "s remontés" : " remonté"} d’un niveau` : ""}`,
  );
}

export async function deplacerDossier(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "dossierId");
  const vers = texte(formData, "parent") || null;

  const d = await prisma.dossierRessource.findUnique({
    where: { id },
    select: { nom: true, parentId: true },
  });
  if (!d) redirectWithErreur("/admin/ressources", "Dossier introuvable.");
  const retour = retourDossier(d.parentId);

  if (vers && (await estDansSaDescendance(id, vers))) {
    redirectWithErreur(
      retour,
      "Un dossier ne peut pas être rangé dans lui-même.",
    );
  }
  if (vers && (await profondeurDossier(vers)) >= PROFONDEUR_MAX) {
    redirectWithErreur(
      retour,
      `On ne range pas plus loin que ${PROFONDEUR_MAX} niveaux.`,
    );
  }

  await prisma.dossierRessource.update({
    where: { id },
    data: { parentId: vers },
  });
  revalideTout();
  redirectWithFlash(retourDossier(vers), `Dossier « ${d.nom} » déplacé`);
}
