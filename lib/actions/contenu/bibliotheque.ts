"use server";

import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { exigerEquipe } from "@/lib/autorisations";
import { dupliquerRessource, effacerRessource } from "@/lib/stockage-ressources";
import type { Prisma } from "@/lib/generated/prisma/client";
import { lirePressePapier, poserPressePapier, viderPressePapier, type ModePressePapier } from "@/lib/presse-papier";
import { acteurEquipe, journal, prochainRang, revalideTout, texte } from "@/lib/actions/contenu/commun";

const coches = (fd: FormData) =>
  fd.getAll("ressource").map(String).filter(Boolean);

const retourBibliotheque = (fd: FormData) => {
  const r = texte(fd, "retour");
  if (r.startsWith("/admin/") && !r.startsWith("//")) return r;
  const d = texte(fd, "dossier");
  return d ? `/admin/ressources?dossier=${d}` : "/admin/ressources";
};

async function mettreAuPressePapier(
  formData: FormData,
  mode: ModePressePapier,
) {
  await exigerEquipe();
  const retour = retourBibliotheque(formData);
  const ids = coches(formData);
  if (!ids.length) {
    redirectWithErreur(retour, "Cochez au moins une ressource.");
  }

  await poserPressePapier({ mode, ids });
  redirectWithFlash(
    retour,
    `${ids.length} ressource${ids.length > 1 ? "s" : ""} ${mode === "couper" ? "à déplacer" : "à copier"} · ouvrez un dossier puis « Coller ici »`,
  );
}

export async function supprimerRessources(formData: FormData) {
  await exigerEquipe();
  const retour = retourBibliotheque(formData);
  const ids = coches(formData);
  if (!ids.length) redirectWithErreur(retour, "Cochez au moins une ressource.");
  const liste = await prisma.resource.findMany({ where: { id: { in: ids } }, select: { id: true, titre: true } });
  if (!liste.length) redirectWithErreur(retour, "Ressources introuvables.");
  const acteur = await acteurEquipe();
  for (const r of liste) {
    await prisma.auditLog.create({
      data: { action: "ressource_supprimee", entite: "Resource", entiteId: r.id, acteur, detail: `« ${r.titre} » et ses fichiers.` },
    });
    await prisma.resource.delete({ where: { id: r.id } });
    await effacerRessource(r.id);
  }
  revalideTout();
  redirectWithFlash(retour, `${liste.length} ressource${liste.length > 1 ? "s" : ""} supprimée${liste.length > 1 ? "s" : ""}`);
}

export async function couperRessources(formData: FormData) {
  await mettreAuPressePapier(formData, "couper");
}

export async function copierRessources(formData: FormData) {
  await mettreAuPressePapier(formData, "copier");
}

export async function annulerPressePapier(formData: FormData) {
  await exigerEquipe();
  await viderPressePapier();
  redirectWithFlash(retourBibliotheque(formData), "Presse-papier vidé");
}

export async function collerRessources(formData: FormData) {
  await exigerEquipe();
  const retour = retourBibliotheque(formData);
  const presse = await lirePressePapier();
  if (!presse) redirectWithErreur(retour, "Le presse-papier est vide.");

  const dossierId = texte(formData, "dossier") || null;
  if (dossierId) {
    const existe = await prisma.dossierRessource.count({
      where: { id: dossierId },
    });
    if (!existe)
      redirectWithErreur("/admin/ressources", "Dossier introuvable.");
  }

  const sources = await prisma.resource.findMany({
    where: { id: { in: presse.ids } },
  });
  if (!sources.length) {
    await viderPressePapier();
    redirectWithErreur(retour, "Ces ressources n’existent plus.");
  }

  const ordre = await prochainRang(dossierId);
  if (presse.mode === "couper") {
    await prisma.resource.updateMany({
      where: {
        id: { in: sources.map((r) => r.id) },
        NOT: { dossierId },
      },
      data: { dossierId, ordre },
    });
  } else {
    for (const r of sources) {
      const copie = await prisma.resource.create({
        data: {
          titre: `${r.titre} (copie)`,
          description: r.description,
          cat: r.cat,
          fmt: r.fmt,
          taille: r.taille,
          date: r.date,
          fichier: r.fichier,
          pages: r.pages,
          cover: r.cover,
          ...(r.contenu === null
            ? {}
            : { contenu: r.contenu as Prisma.InputJsonValue }),
          type: r.type,
          prix: r.prix,
          dossierId,
          ordre,
        },
      });
      await dupliquerRessource(r.id, copie.id);
    }
  }

  await viderPressePapier();
  revalideTout();
  const n = sources.length;
  redirectWithFlash(
    retour,
    `${n} ressource${n > 1 ? "s" : ""} ${presse.mode === "couper" ? "déplacée" : "copiée"}${n > 1 ? "s" : ""} ici`,
  );
}

export async function ouvrirAccesRessources(formData: FormData) {
  const user = await exigerEquipe();
  const retour = retourBibliotheque(formData);

  const ressources = coches(formData);
  const membres = formData.getAll("membre").map(String).filter(Boolean);
  if (!ressources.length)
    redirectWithErreur(retour, "Aucune ressource choisie.");
  if (!membres.length)
    redirectWithErreur(retour, "Choisissez au moins une entreprise.");

  const payantes = await prisma.resource.findMany({
    where: { id: { in: ressources }, type: "payant" },
    select: { id: true, titre: true },
  });
  if (!payantes.length) {
    redirectWithErreur(
      retour,
      "Ces ressources sont incluses dans l’adhésion : tout membre à jour y accède déjà.",
    );
  }

  const { count } = await prisma.accesRessource.createMany({
    data: payantes.flatMap((r) =>
      membres.map((memberId) => ({
        resourceId: r.id,
        memberId,
        ouvertPar: user.nom,
      })),
    ),
    skipDuplicates: true,
  });

  for (const r of payantes) {
    await journal(
      "acces_ouvert",
      "Resource",
      r.id,
      `${membres.length} entreprise${membres.length > 1 ? "s" : ""} · ${r.titre}`,
    );
  }

  revalideTout();
  redirectWithFlash(
    retour,
    count
      ? `${count} accès ouvert${count > 1 ? "s" : ""}`
      : "Ces accès étaient déjà ouverts",
  );
}

export async function retirerAccesRessource(formData: FormData) {
  await exigerEquipe();
  const resourceId = texte(formData, "resourceId");
  const memberId = texte(formData, "membreId");
  const retour = retourBibliotheque(formData);

  const acces = await prisma.accesRessource.findUnique({
    where: { resourceId_memberId: { resourceId, memberId } },
    include: {
      member: { select: { nom: true } },
      resource: { select: { titre: true } },
    },
  });
  if (!acces) redirectWithErreur(retour, "Cet accès n’existe plus.");

  await prisma.accesRessource.delete({ where: { id: acces.id } });
  await journal(
    "acces_retire",
    "Resource",
    resourceId,
    `${acces.member.nom} · ${acces.resource.titre}`,
  );
  revalideTout();
  redirectWithFlash(retour, `Accès retiré à ${acces.member.nom}`);
}

export async function mettreUneAuPressePapier(
  id: string,
  mode: ModePressePapier,
  dossier: string | null,
) {
  await exigerEquipe();
  await poserPressePapier({ mode, ids: [id] });
  redirectWithFlash(
    dossier ? `/admin/ressources?dossier=${dossier}` : "/admin/ressources",
    `Ressource ${mode === "couper" ? "à déplacer" : "à copier"} · ouvrez un dossier puis « Coller ici »`,
  );
}

export async function ouvrirAccesPour(resourceId: string, membreIds: string[]) {
  const user = await exigerEquipe();
  if (!membreIds.length) return;

  const r = await prisma.resource.findUnique({
    where: { id: resourceId },
    select: { id: true, titre: true, type: true },
  });
  if (!r || r.type !== "payant") return;

  await prisma.accesRessource.createMany({
    data: membreIds.map((memberId) => ({
      resourceId: r.id,
      memberId,
      ouvertPar: user.nom,
    })),
    skipDuplicates: true,
  });
  await journal(
    "acces_ouvert",
    "Resource",
    r.id,
    `${membreIds.length} entreprise${membreIds.length > 1 ? "s" : ""} · ${r.titre}`,
  );
  revalideTout();
}

export async function retirerAccesPour(resourceId: string, memberId: string) {
  await exigerEquipe();
  const acces = await prisma.accesRessource.findUnique({
    where: { resourceId_memberId: { resourceId, memberId } },
    include: {
      member: { select: { nom: true } },
      resource: { select: { titre: true } },
    },
  });
  if (!acces) return;

  await prisma.accesRessource.delete({ where: { id: acces.id } });
  await journal(
    "acces_retire",
    "Resource",
    resourceId,
    `${acces.member.nom} · ${acces.resource.titre}`,
  );
  revalideTout();
}
