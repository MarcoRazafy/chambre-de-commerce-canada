"use server";

import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { ImageRefusee } from "@/lib/uploads";
import { PHOTOS_PAR_PRODUIT } from "@/lib/membership";
import { champsProduit, creerProduit, recevoirPhotosProduit } from "@/lib/produits";
import { exigerFiche, exigerProduit } from "@/lib/autorisations";
import { retourInterne, revalideTout, texte, tracerEquipe } from "@/lib/actions/membres/commun";

export async function ajouterService(formData: FormData) {
  const retour = retourInterne(formData, "/membre/profil");
  const { memberId, estEquipe } = await exigerFiche(
    texte(formData, "memberId"),
    retour,
  );
  if (!champsProduit(formData).label) {
    redirectWithErreur(retour, "Le titre est obligatoire.");
  }

  let label: string | null = null;
  try {
    label = await creerProduit(formData, memberId);
  } catch (e) {
    if (e instanceof ImageRefusee) redirectWithErreur(retour, e.message);
    throw e;
  }

  await tracerEquipe(
    estEquipe,
    memberId,
    retour,
    `Offre ajoutée : « ${label} ».`,
  );
  revalideTout();
  redirectWithFlash(retour, `« ${label} » ajouté au catalogue.`);
}

export async function modifierService(formData: FormData) {
  const id = texte(formData, "produitId");
  const retour = retourInterne(formData, "/membre/profil");
  const { estEquipe } = await exigerProduit(id, retour);
  const champs = champsProduit(formData);
  if (!champs.label) redirectWithErreur(retour, "Le titre est obligatoire.");

  const actuel = await prisma.produit.findUnique({ where: { id } });
  if (!actuel) redirectWithErreur(retour, "Offre introuvable.");

  const retirees = new Set(formData.getAll("retirer").map(String));
  const conservees = actuel.photos.filter((url) => !retirees.has(url));

  let ajoutees: string[] = [];
  try {
    ajoutees = await recevoirPhotosProduit(
      formData,
      actuel.memberId,
      PHOTOS_PAR_PRODUIT - conservees.length,
    );
  } catch (e) {
    if (e instanceof ImageRefusee) redirectWithErreur(retour, e.message);
    throw e;
  }

  await prisma.produit.update({
    where: { id },
    data: { ...champs, photos: [...conservees, ...ajoutees] },
  });

  await tracerEquipe(
    estEquipe,
    actuel.memberId,
    retour,
    `Offre modifiée : « ${champs.label} ».`,
  );
  revalideTout();
  redirectWithFlash(retour, `« ${champs.label} » mis à jour.`);
}

export async function supprimerService(formData: FormData) {
  const id = texte(formData, "produitId");
  const retour = retourInterne(formData, "/membre/profil");
  const { estEquipe } = await exigerProduit(id, retour);
  const actuel = await prisma.produit.findUnique({
    where: { id },
    select: { label: true, memberId: true },
  });
  if (!actuel) redirectWithErreur(retour, "Offre introuvable.");

  await prisma.produit.delete({ where: { id } });

  await tracerEquipe(
    estEquipe,
    actuel.memberId,
    retour,
    `Offre retirée : « ${actuel.label} ».`,
  );
  revalideTout();
  redirectWithFlash(retour, `« ${actuel.label} » retiré du catalogue.`);
}
