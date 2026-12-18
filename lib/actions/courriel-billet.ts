"use server";

import { revalidatePath } from "next/cache";
import { exigerAdministrateur } from "@/lib/autorisations";
import { courrielBillet } from "@/lib/billet-courriel";
import { courrielsActifs, envoyerCourriel, urlPublique } from "@/lib/courriel";
import { chambreCourante } from "@/lib/chambre-courante";
import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { lireDoc } from "@/lib/lettre-blocs";
import { PAGE_COURRIEL_BILLET } from "@/lib/pages-reglages";

async function enregistrer(billetSujet: string, billetContenu: string) {
  await prisma.profilChambre.upsert({
    where: { chambreId: await chambreCourante() },
    create: { billetSujet, billetContenu },
    update: { billetSujet, billetContenu },
  });
  revalidatePath(PAGE_COURRIEL_BILLET);
}

export async function enregistrerCourrielBillet(formData: FormData) {
  const moi = await exigerAdministrateur(PAGE_COURRIEL_BILLET);
  const sujet = String(formData.get("sujet") ?? "").trim().slice(0, 200);
  const doc = lireDoc(String(formData.get("contenu") ?? "").slice(0, 200_000));
  if (!sujet || !doc?.sections.length) redirectWithErreur(PAGE_COURRIEL_BILLET, "Indiquez l’objet et le texte du courriel.");
  const contenu = JSON.stringify(doc);
  await enregistrer(sujet, contenu);
  if (formData.get("intention") !== "essai") redirectWithFlash(PAGE_COURRIEL_BILLET, "Courriel « Confirmation d’inscription à l’événement » enregistré");

  if (!courrielsActifs()) redirectWithErreur(PAGE_COURRIEL_BILLET, "Courriel enregistré, mais l’envoi n’est pas configuré : l’essai n’est pas parti.");
  const essai = await courrielBillet(
    moi.email,
    {
      evenement: "Événement d’essai",
      quand: "Jeudi à 18 h",
      lieu: "Lieu de l’événement",
      participants: [{ nom: moi.nom, code: "ESSAI-0000" }],
      lien: await urlPublique(PAGE_COURRIEL_BILLET),
    },
    { sujet: `[Essai] ${sujet}`, contenu },
  );
  if (!(await envoyerCourriel(essai))) redirectWithErreur(PAGE_COURRIEL_BILLET, "Courriel enregistré, mais l’essai n’est pas parti. Réessayez dans un instant.");
  redirectWithFlash(PAGE_COURRIEL_BILLET, `Essai envoyé à ${moi.email}`);
}

export async function retablirCourrielBillet() {
  await exigerAdministrateur(PAGE_COURRIEL_BILLET);
  await enregistrer("", "");
  redirectWithFlash(PAGE_COURRIEL_BILLET, "Texte d’origine rétabli");
}
