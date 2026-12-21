"use server";

import { revalidatePath } from "next/cache";
import { quandEvenement } from "@/lib/billets";
import { exigerEquipe } from "@/lib/autorisations";
import { courrielBillet } from "@/lib/billet-courriel";
import { courrielsActifs, envoyerCourriel, urlPublique } from "@/lib/courriel";
import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { lireDoc } from "@/lib/lettre-blocs";

const onglet = (id: string) => `/admin/evenements/${id}?vue=courriel`;

export async function enregistrerCourrielBillet(formData: FormData) {
  const moi = await exigerEquipe();
  const id = String(formData.get("eventId") ?? "");
  const retour = `${onglet(id)}&confirmation=1`;
  const e = await prisma.event.findUnique({ where: { id }, select: { id: true, titre: true, date: true, debut: true, fin: true, lieu: true } });
  if (!e) redirectWithErreur("/admin/evenements", "Événement introuvable.");
  const sujet = String(formData.get("sujet") ?? "").trim().slice(0, 200);
  const doc = lireDoc(String(formData.get("contenu") ?? "").slice(0, 200_000));
  if (!sujet || !doc?.sections.length) redirectWithErreur(retour, "Indiquez l’objet et le texte du courriel.");
  const contenu = JSON.stringify(doc);
  await prisma.event.update({ where: { id }, data: { confirmationSujet: sujet, confirmationContenu: contenu } });
  revalidatePath(onglet(id));
  if (formData.get("intention") !== "essai") redirectWithFlash(onglet(id), "Confirmation d’inscription enregistrée");

  if (!courrielsActifs()) redirectWithErreur(retour, "Lettre enregistrée, mais l’envoi n’est pas configuré : l’essai n’est pas parti.");
  const essai = await courrielBillet(
    moi.email,
    {
      evenementId: id,
      evenement: e.titre,
      quand: quandEvenement(e),
      lieu: e.lieu,
      participants: [{ nom: moi.nom, code: "ESSAI-0000" }],
      lien: await urlPublique(onglet(id)),
    },
    { sujet: `[Essai] ${sujet}`, contenu },
  );
  if (!(await envoyerCourriel(essai))) redirectWithErreur(retour, "Lettre enregistrée, mais l’essai n’est pas parti. Réessayez dans un instant.");
  redirectWithFlash(retour, `Essai envoyé à ${moi.email}`);
}

export async function retablirCourrielBillet(formData: FormData) {
  await exigerEquipe();
  const id = String(formData.get("eventId") ?? "");
  await prisma.event.updateMany({ where: { id }, data: { confirmationSujet: "", confirmationContenu: "" } });
  revalidatePath(onglet(id));
  redirectWithFlash(onglet(id), "Texte d’origine rétabli");
}
