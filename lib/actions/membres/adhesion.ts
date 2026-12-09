"use server";

import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { jourBase, jourSaisi } from "@/lib/format";
import { fmtCotisation, libelleFormule } from "@/lib/membership";
import { formuleProposee, SELECT_FORMULE } from "@/lib/formules";
import { PROVISOIRE } from "@/lib/accueil";
import { secteurOuProvisoire } from "@/lib/secteurs";
import { exigerEquipe } from "@/lib/autorisations";
import type { MemberStatus, MemberType } from "@/lib/types";
import { limiteAtteinte } from "@/lib/limites-offre";
import { acteurEquipe, journal, revalideTout, texte } from "@/lib/actions/membres/commun";

const ADRESSE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function modifierDateAdhesion(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "memberId");
  const retour = `/admin/membres/${id}`;
  const jour = jourSaisi(texte(formData, "adhesion"));
  if (!jour) redirectWithErreur(retour, "Indiquez une date d’adhésion valide.");

  const avant = await prisma.member.findUnique({
    where: { id },
    select: { nom: true, adhesion: true },
  });
  if (!avant) redirectWithErreur("/admin/membres", "Membre introuvable.");

  const ancienne = avant.adhesion.toISOString().slice(0, 10);
  if (ancienne === jour) redirectWithFlash(retour, "Date d’adhésion inchangée");

  await prisma.member.update({
    where: { id },
    data: { adhesion: jourBase(jour) },
  });
  await journal(
    "adhesion_modifiee",
    "Member",
    id,
    await acteurEquipe(),
    `${avant.nom} · adhésion du ${ancienne} au ${jour}.`,
  );
  revalideTout();
  redirectWithFlash(retour, "Date d’adhésion mise à jour");
}

export async function modifierFormule(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "memberId");
  const retour = `/admin/membres/${id}`;
  const formule = await formuleProposee(texte(formData, "formule"));
  if (!formule) {
    redirectWithErreur(retour, "Choisissez une formule de la grille.");
  }

  const avant = await prisma.member.findUnique({
    where: { id },
    select: { nom: true, formule: SELECT_FORMULE },
  });
  if (!avant) redirectWithErreur("/admin/membres", "Membre introuvable.");
  if (avant.formule?.id === formule.id) {
    redirectWithFlash(retour, "Formule inchangée");
  }

  await prisma.member.update({ where: { id }, data: { formuleId: formule.id } });
  await journal(
    "formule_modifiee",
    "Member",
    id,
    await acteurEquipe(),
    `${avant.nom} · ${libelleFormule(avant.formule)} → ${libelleFormule(formule)} (${fmtCotisation(formule)} par an).`,
  );
  revalideTout();
  redirectWithFlash(
    retour,
    `Formule mise à jour : ${libelleFormule(formule)} · ${fmtCotisation(formule)} par an`,
  );
}

export async function createMember(formData: FormData) {
  await exigerEquipe();
  const type = (texte(formData, "type") || "morale") as MemberType;
  const rep = texte(formData, "rep") || "À préciser";
  const nomSaisi = texte(formData, "nom");
  const nom = nomSaisi || (type === "physique" ? rep : "");

  if (!nom) {
    redirectWithErreur("/admin/membres", "Le nom de l’entreprise est requis.");
  }
  const limite = await limiteAtteinte("membres");
  if (limite) redirectWithErreur("/admin/membres", limite);

  const email = texte(formData, "email").toLowerCase();
  if (!email) {
    redirectWithErreur(
      "/admin/membres",
      "Indiquez l’adresse e-mail du contact : c’est à elle que partira son accès.",
    );
  }
  if (!ADRESSE.test(email)) {
    redirectWithErreur(
      "/admin/membres",
      `« ${email} » n’est pas une adresse e-mail valide.`,
    );
  }
  const occupe = await prisma.user.findFirst({
    where: { email },
    select: { role: true, member: { select: { nom: true } } },
  });
  if (occupe) {
    redirectWithErreur(
      "/admin/membres",
      `${email} a déjà un compte${
        occupe.role === "admin"
          ? " dans l’équipe"
          : occupe.member
            ? ` (${occupe.member.nom})`
            : ""
      } : indiquez une autre adresse pour le contact de ce membre.`,
    );
  }

  const formule = await formuleProposee(texte(formData, "formule"));

  const m = await prisma.member.create({
    data: {
      type,
      nom,
      ...(formule ? { formuleId: formule.id } : {}),
      secteur: secteurOuProvisoire(
        texte(formData, "secteur"),
        PROVISOIRE.secteur,
      ),
      ville: texte(formData, "ville") || "Antananarivo",
      statut: (texte(formData, "statut") || "en_attente") as MemberStatus,
      adhesion: jourBase(),
      activite: texte(formData, "desc").slice(0, 120) || "Activité à préciser.",
      desc: texte(formData, "desc") || "Description à compléter.",
    },
  });

  await prisma.user.create({
    data: {
      role: "membre",
      nom: rep,
      fonction: texte(formData, "repTitre") || "Représentant(e)",
      email,
      tel: texte(formData, "tel") || null,
      memberId: m.id,
      contactPrincipal: true,
    },
  });

  await journal(
    "membre_cree",
    "Member",
    m.id,
    await acteurEquipe(),
    `Ajout manuel de ${nom}.`,
  );
  revalideTout();
  redirectWithFlash(
    `/admin/membres/${m.id}`,
    `${nom} a été ajouté · « Envoyer l’accès » lui envoie son lien de connexion`,
  );
}
