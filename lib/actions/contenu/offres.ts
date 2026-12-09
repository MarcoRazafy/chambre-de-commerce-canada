"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { OFFRE_CANCHAM, estEmplacementOffre } from "@/lib/offres";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { estCheminFerme, normaliserLien, normaliserSite } from "@/lib/liens";
import { ADRESSE_PLATEFORME, urlPublique } from "@/lib/courriel";
import { headers } from "next/headers";
import { exigerEquipe } from "@/lib/autorisations";
import { ImageRefusee, enregistrerImage } from "@/lib/uploads";
import { journal, revalideTout, texte } from "@/lib/actions/contenu/commun";

export async function enregistrerOffre(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "offerId");
  const titre = texte(formData, "titre");
  const desc = texte(formData, "desc");
  const memberId = texte(formData, "memberId");
  const retour = "/admin/offres";

  if (!titre || !desc) {
    redirectWithErreur(retour, "Le titre et la description sont requis.");
  }
  const saisieLien = texte(formData, "lien");
  const lien = saisieLien ? normaliserSite(saisieLien) : null;
  if (saisieLien && !lien) {
    redirectWithErreur(
      retour,
      "Le lien « En profiter » n’est pas une adresse web valide.",
    );
  }
  const prix = texte(formData, "prix").slice(0, 60) || null;
  const parCancham = memberId === OFFRE_CANCHAM;
  const membre = parCancham
    ? { nom: "la Chambre" }
    : await prisma.member.findUnique({
        where: { id: memberId },
        select: { nom: true },
      });
  if (!membre) redirectWithErreur(retour, "Choisissez qui propose l’offre.");
  const proposePar = parCancham ? null : memberId;

  const saisieEmplacement = texte(formData, "emplacement");
  const emplacement = estEmplacementOffre(saisieEmplacement)
    ? saisieEmplacement
    : "partout";

  let image: string | null = null;
  try {
    image = await enregistrerImage(formData.get("image"), {
      prefixe: "offre",
      largeur: 1200,
    });
  } catch (e) {
    if (e instanceof ImageRefusee) redirectWithErreur(retour, e.message);
    throw e;
  }
  const retirerImage = texte(formData, "retirerImage") === "1";

  if (id) {
    await prisma.offer.update({
      where: { id },
      data: {
        titre,
        desc,
        memberId: proposePar,
        lien,
        prix,
        emplacement,
        ...(image ? { image } : retirerImage ? { image: null } : {}),
      },
    });
  } else {
    await prisma.offer.create({
      data: { titre, desc, memberId: proposePar, lien, prix, image, emplacement },
    });
  }
  revalideTout();
  redirectWithFlash(
    retour,
    id ? "Offre mise à jour" : `Offre de ${membre.nom} publiée`,
  );
}

export async function deleteOffer(formData: FormData) {
  await exigerEquipe();
  await prisma.offer.deleteMany({ where: { id: texte(formData, "offerId") } });
  revalideTout();
  redirectWithFlash("/admin/offres", "Offre retirée");
}

async function originesPlateforme(): Promise<string[]> {
  const hote = (await headers()).get("host");
  return [
    await urlPublique("/"),
    ADRESSE_PLATEFORME,
    ...(hote ? [`https://${hote}`] : []),
  ];
}

export async function saveService(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "serviceId");
  const type = texte(formData, "type") === "payant" ? "payant" : "gratuit";
  const titre = texte(formData, "titre");
  const desc = texte(formData, "desc");
  const prix = type === "payant" ? Math.round(Number(formData.get("prix"))) : 0;
  const retour = "/admin/offres-cancham";

  if (!titre || !desc) {
    redirectWithErreur(retour, "Le titre et la description sont requis.");
  }
  if (type === "payant" && (!Number.isFinite(prix) || prix <= 0)) {
    redirectWithErreur(retour, "Indiquez le tarif d’un service payant.");
  }

  const lienSaisi = texte(formData, "lien");
  const lien = lienSaisi
    ? normaliserLien(lienSaisi, await originesPlateforme())
    : null;
  if (lienSaisi && !lien) {
    redirectWithErreur(
      retour,
      `« ${lienSaisi.slice(0, 80)} » n’est pas un lien valide.`,
    );
  }
  if (lien && estCheminFerme(lien)) {
    redirectWithErreur(
      retour,
      "Ce lien mène à l’espace de l’équipe : les membres ne peuvent pas l’ouvrir. Copiez plutôt le lien du rendez-vous.",
    );
  }

  let image: string | null = null;
  try {
    image = await enregistrerImage(formData.get("image"), {
      prefixe: "service",
      largeur: 1200,
    });
  } catch (e) {
    if (e instanceof ImageRefusee) redirectWithErreur(retour, e.message);
    throw e;
  }
  const retirerImage = texte(formData, "retirerImage") === "1";

  const data = {
    titre,
    desc,
    type,
    prix,
    lien,
    ...(image ? { image } : retirerImage ? { image: null } : {}),
  } as const;
  const service = id
    ? await prisma.canchamService.update({ where: { id }, data })
    : await prisma.canchamService.create({
        data: {
          ...data,
          icon: "award",
          ordre:
            ((await prisma.canchamService.aggregate({ _max: { ordre: true } }))
              ._max.ordre ?? -1) + 1,
        },
      });

  await journal(
    id ? "service_modifie" : "service_ajoute",
    "CanchamService",
    service.id,
    `« ${titre} » · ${type === "payant" ? `${prix.toLocaleString("fr-FR")} $` : "inclus"}${lien ? ` · lien : ${lien}` : ""}.`,
  );
  revalideTout();
  redirectWithFlash(
    retour,
    id ? "Service mis à jour" : "Service publié auprès des membres",
  );
}

export async function deleteService(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "serviceId");
  const s = await prisma.canchamService.findUnique({
    where: { id },
    select: { titre: true },
  });
  if (!s) redirectWithErreur("/admin/offres-cancham", "Service introuvable.");

  await journal("service_supprime", "CanchamService", id, `« ${s.titre} ».`);
  await prisma.canchamService.delete({ where: { id } });
  revalideTout();
  redirectWithFlash("/admin/offres-cancham", `« ${s.titre} » retiré`);
}

export async function deplacerService(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "serviceId");
  const sens = texte(formData, "sens") === "haut" ? -1 : 1;
  const retour = "/admin/offres-cancham";

  const courant = await prisma.canchamService.findUnique({ where: { id } });
  if (!courant) redirectWithErreur(retour, "Service introuvable.");

  const liste = await prisma.canchamService.findMany({
    where: { type: courant.type },
    orderBy: [{ ordre: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  const i = liste.findIndex((x) => x.id === id);
  const j = i + sens;
  if (j < 0 || j >= liste.length) redirect(retour);

  [liste[i], liste[j]] = [liste[j], liste[i]];
  await prisma.$transaction(
    liste.map((x, ordre) =>
      prisma.canchamService.update({ where: { id: x.id }, data: { ordre } }),
    ),
  );
  revalideTout();
  redirect(retour);
}
