"use server";

import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { enregistrerImage, ImageRefusee } from "@/lib/uploads";
import { supprimerVideo } from "@/lib/videos";
import { normaliserSite } from "@/lib/liens";
import { cadrageValide } from "@/lib/cadrage";
import { PAYS } from "@/lib/accueil";
import { estSecteur } from "@/lib/secteurs";
import { BESOINS_PAR_FICHE } from "@/lib/membership";
import { exigerFiche } from "@/lib/autorisations";
import { acteurDepuis, journal, retourInterne, revalideTout, texte, tracerEquipe } from "@/lib/actions/membres/commun";

export async function updateMemberProfile(formData: FormData) {
  const retour = retourInterne(formData, "/membre/profil");
  const { memberId: id, estEquipe } = await exigerFiche(
    texte(formData, "memberId"),
    retour,
  );

  const actuel = await prisma.member.findUnique({
    where: { id },
    select: { cover: true, logo: true, nom: true, pays: true },
  });
  if (!actuel) redirectWithErreur(retour, "Fiche introuvable.");

  const nom = texte(formData, "nom").slice(0, 120);
  if (!nom) {
    redirectWithErreur(retour, "Le nom de l’entreprise est requis.");
  }
  const paysSaisi = texte(formData, "pays");
  const pays =
    (PAYS as readonly string[]).includes(paysSaisi) || paysSaisi === actuel.pays
      ? paysSaisi
      : undefined;

  const siteSaisi = texte(formData, "siteweb");
  const siteweb = normaliserSite(siteSaisi);
  if (siteSaisi && !siteweb) {
    redirectWithErreur(
      retour,
      `« ${siteSaisi} » n’est pas une adresse de site valide.`,
    );
  }

  let couverture: string | null = null;
  let logo: string | null = null;
  try {
    couverture = await enregistrerImage(formData.get("cover"), {
      prefixe: `couverture-${id}`,
      largeur: 1600,
    });
    logo = await enregistrerImage(formData.get("logo"), {
      prefixe: `logo-${id}`,
      largeur: 600,
      transparence: true,
    });
  } catch (e) {
    if (e instanceof ImageRefusee) redirectWithErreur(retour, e.message);
    throw e;
  }

  await prisma.member.update({
    where: { id },
    data: {
      nom,
      ville: texte(formData, "ville").slice(0, 80) || undefined,
      pays,
      motivation: texte(formData, "motivation").slice(0, 1000) || null,
      secteur: estSecteur(texte(formData, "secteur"))
        ? texte(formData, "secteur")
        : undefined,
      activite: texte(formData, "activite") || undefined,
      desc: texte(formData, "desc") || undefined,
      besoins: texte(formData, "besoins") || null,
      interets: null,
      siteweb,
      cover: couverture ?? actuel.cover,
      ...(couverture ? { coverX: 50, coverY: 50 } : {}),
      logo: logo ?? actuel.logo,
    },
  });

  if (nom !== actuel.nom) {
    await journal(
      "membre_renomme",
      "Member",
      id,
      await acteurDepuis(retour),
      `« ${actuel.nom} » devient « ${nom} ».`,
    );
  }

  await tracerEquipe(estEquipe, id, retour, "Présentation de la fiche.");
  revalideTout();
  redirectWithFlash(retour, "Fiche mise à jour");
}

export async function repositionnerCouverture(demande: {
  memberId: string;
  x: number;
  y: number;
  retour: string;
}): Promise<{ ok: true } | { erreur: string }> {
  const r = String(demande?.retour ?? "");
  const retour =
    r.startsWith("/") && !r.startsWith("//") ? r : "/membre/profil";
  const { memberId: id, estEquipe } = await exigerFiche(
    String(demande?.memberId ?? ""),
    retour,
  );

  if (
    demande == null ||
    typeof demande !== "object" ||
    !Number.isFinite(Number(demande.x)) ||
    !Number.isFinite(Number(demande.y))
  ) {
    return { erreur: "Cadrage illisible." };
  }

  const actuel = await prisma.member.findUnique({
    where: { id },
    select: { cover: true, coverX: true, coverY: true },
  });
  if (!actuel) return { erreur: "Fiche introuvable." };
  if (!actuel.cover) {
    return { erreur: "Cette fiche n’a pas de photo de couverture." };
  }

  const { x, y } = cadrageValide(demande.x, demande.y);
  if (x !== actuel.coverX || y !== actuel.coverY) {
    await prisma.member.update({
      where: { id },
      data: { coverX: x, coverY: y },
    });
    await tracerEquipe(estEquipe, id, retour, "Cadrage de la couverture.");
    revalideTout();
  }
  return { ok: true };
}

export async function retirerVideoPresentation(formData: FormData) {
  const retour = retourInterne(formData, "/membre/profil");
  const { memberId: id, estEquipe } = await exigerFiche(
    texte(formData, "memberId"),
    retour,
  );

  const actuel = await prisma.member.findUnique({
    where: { id },
    select: { video: true },
  });
  if (!actuel) redirectWithErreur(retour, "Fiche introuvable.");

  if (actuel.video) {
    await prisma.member.update({ where: { id }, data: { video: null } });
    await supprimerVideo(actuel.video);
    await tracerEquipe(estEquipe, id, retour, "Vidéo de présentation retirée.");
    revalideTout();
  }
  redirectWithFlash(retour, "Vidéo de présentation retirée");
}

export async function ajouterBesoin(formData: FormData) {
  const retour = retourInterne(formData, "/membre/profil");
  const { memberId, estEquipe } = await exigerFiche(
    texte(formData, "memberId"),
    retour,
  );
  const besoin = texte(formData, "besoin").replace(/\s+/g, " ").slice(0, 200);
  if (!besoin) redirectWithErreur(retour, "Décrivez ce que vous recherchez.");

  const m = await prisma.member.findUnique({
    where: { id: memberId },
    select: { besoins: true, interets: true },
  });
  const lignes = [m?.besoins, m?.interets]
    .flatMap((t) => (t ?? "").split("\n"))
    .map((l) => l.trim())
    .filter(Boolean);
  if (lignes.length >= BESOINS_PAR_FICHE) {
    redirectWithErreur(
      retour,
      `${BESOINS_PAR_FICHE} besoins au plus : retirez-en un en modifiant la fiche.`,
    );
  }

  await prisma.member.update({
    where: { id: memberId },
    data: { besoins: [...lignes, besoin].join("\n"), interets: null },
  });
  await tracerEquipe(
    estEquipe,
    memberId,
    retour,
    `Besoin ajouté : « ${besoin} ».`,
  );
  revalideTout();
  redirectWithFlash(retour, "Besoin ajouté à la fiche");
}
