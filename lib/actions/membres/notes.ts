"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { exigerEquipe } from "@/lib/autorisations";
import { COMMENTAIRE_MAX, texte } from "@/lib/actions/membres/commun";

export async function ajouterNoteMembre(formData: FormData) {
  const user = await exigerEquipe();
  const memberId = texte(formData, "memberId");
  const retour = `/admin/membres/${memberId}`;

  const contenu = texte(formData, "texte");
  if (!contenu) redirectWithErreur(retour, "Le commentaire est vide.");
  if (contenu.length > COMMENTAIRE_MAX) {
    redirectWithErreur(
      retour,
      `Le commentaire dépasse ${COMMENTAIRE_MAX} caractères : gardez l’essentiel.`,
    );
  }

  const membre = await prisma.member.findUnique({
    where: { id: memberId },
    select: { id: true },
  });
  if (!membre) redirectWithErreur("/admin/membres", "Membre introuvable.");

  await prisma.noteMembre.create({
    data: { memberId, texte: contenu, auteur: user.nom, userId: user.id },
  });
  revalidatePath(retour);
  redirectWithFlash(retour, "Commentaire ajouté");
}

export async function supprimerNoteMembre(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "noteId");

  const note = await prisma.noteMembre.findUnique({
    where: { id },
    select: { memberId: true },
  });
  if (!note) redirectWithErreur("/admin/membres", "Commentaire introuvable.");

  const retour = `/admin/membres/${note.memberId}`;
  await prisma.noteMembre.delete({ where: { id } });
  revalidatePath(retour);
  redirectWithFlash(retour, "Commentaire retiré");
}
