"use server";

import { prisma } from "@/lib/db";
import { courrielsActifs, envoyerCourriel, urlPublique } from "@/lib/courriel";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { destinataireDe, SELECTION_DESTINATAIRE } from "@/lib/factures";
import { cotisationEnLigne } from "@/lib/cotisation";
import { creerJeton } from "@/lib/jetons";
import { fmtCotisation, libelleFormule } from "@/lib/membership";
import { SELECT_FORMULE } from "@/lib/formules";
import { courrielDemandeApprouvee, courrielInvitation } from "@/lib/modeles-courriels";
import { supprimerVideo } from "@/lib/videos";
import { exigerContact, exigerEquipe } from "@/lib/autorisations";
import { COMMENTAIRE_MAX, acteurDepuis, acteurEquipe, inviter, journal, retourInterne, revalideTout, suiteInvitation, texte } from "@/lib/actions/membres/commun";

function suiteAcces(envoye: boolean, email: string): string {
  if (envoye) return `lien de connexion envoyé à ${email}`;
  return courrielsActifs()
    ? `l’e-mail n’a pas pu partir vers ${email} : réessayez dans un instant`
    : "e-mails non configurés : le lien est écrit dans le journal du serveur";
}

export async function donnerAcces(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "memberId");
  const retour = retourInterne(formData, `/admin/membres/${id}`);

  const m = await prisma.member.findUnique({
    where: { id },
    select: { nom: true, type: true, statut: true, formule: SELECT_FORMULE },
  });
  if (!m) redirectWithErreur("/admin/membres", "Membre introuvable.");
  const contact = await prisma.user.findFirst({
    where: { memberId: id, role: "membre" },
    orderBy: [{ contactPrincipal: "desc" }, { createdAt: "asc" }],
    select: { id: true, nom: true, email: true, motDePasse: true },
  });
  if (!contact) {
    redirectWithErreur(
      retour,
      `${m.nom} n’a aucun contact : il faut une adresse e-mail pour lui envoyer son accès.`,
    );
  }

  const candidature = m.statut === "candidature";
  if (!candidature && contact.motDePasse) {
    redirectWithFlash(
      retour,
      `${contact.nom} a déjà son accès : il se connecte avec ${contact.email}`,
    );
  }

  const acteur = await acteurEquipe();
  if (candidature) {
    await prisma.member.update({
      where: { id },
      data: { statut: "en_attente" },
    });
    await journal(
      "candidature_approuvee",
      "Member",
      id,
      acteur,
      `${m.nom} · en attente du paiement de la cotisation.`,
    );
  }

  const lien = contact.motDePasse
    ? await urlPublique(
        `/auth?${new URLSearchParams({ email: contact.email })}`,
      )
    : `${await urlPublique("/auth/nouveau-mot-de-passe")}?jeton=${await creerJeton(contact.id, "invitation")}`;
  const envoye = await envoyerCourriel(
    candidature
      ? courrielDemandeApprouvee(contact.email, {
          nom: contact.nom,
          entreprise: m.nom,
          formule: m.formule ? libelleFormule(m.formule) : null,
          montant: m.formule ? fmtCotisation(m.formule) : null,
          enLigne: await cotisationEnLigne(m.formule),
          lien,
          creerMotDePasse: !contact.motDePasse,
        })
      : courrielInvitation(
          contact.email,
          contact.nom,
          m.type === "morale" ? m.nom : null,
          lien,
        ),
  );
  if (!envoye && courrielsActifs() && !contact.motDePasse) {
    await prisma.jetonCompte.deleteMany({
      where: { userId: contact.id, usage: "invitation", utiliseLe: null },
    });
  }
  await journal(
    "acces_envoye",
    "Member",
    id,
    acteur,
    `Accès envoyé à ${contact.nom} (${contact.email})${envoye ? "" : " · e-mail non parti"}.`,
  );

  revalideTout();
  const debut = candidature ? `Demande de ${m.nom} validée · ` : "";
  const message = `${debut}${suiteAcces(envoye, contact.email)}`;
  if (!envoye && courrielsActifs()) redirectWithErreur(retour, message);
  redirectWithFlash(retour, message);
}

export async function rejectCandidature(formData: FormData) {
  const user = await exigerEquipe();
  const id = texte(formData, "memberId");
  const m = await prisma.member.findUnique({
    where: { id },
    select: { nom: true, statut: true },
  });
  if (!m) redirectWithErreur("/admin/membres", "Demande introuvable.");
  if (m.statut !== "candidature") {
    redirectWithErreur(
      `/admin/membres/${id}`,
      m.statut === "refusee"
        ? "Cette demande est déjà refusée."
        : "Cette demande n’est plus à l’examen : elle a déjà été tranchée.",
    );
  }

  const commentaire = texte(formData, "commentaire");
  if (!commentaire) {
    redirectWithErreur(
      `/admin/membres/${id}`,
      "Indiquez pourquoi la demande n’est pas validée : ce commentaire reste au dossier.",
    );
  }
  if (commentaire.length > COMMENTAIRE_MAX) {
    redirectWithErreur(
      `/admin/membres/${id}`,
      `Le commentaire dépasse ${COMMENTAIRE_MAX} caractères : gardez l’essentiel.`,
    );
  }

  await prisma.$transaction([
    prisma.member.update({ where: { id }, data: { statut: "refusee" } }),
    prisma.noteMembre.create({
      data: {
        memberId: id,
        texte: commentaire,
        auteur: user.nom,
        userId: user.id,
      },
    }),
  ]);
  await journal(
    "candidature_refusee",
    "Member",
    id,
    await acteurEquipe(),
    `Demande de ${m.nom} refusée : « ${commentaire.length > 160 ? `${commentaire.slice(0, 157)}…` : commentaire} ».`,
  );
  revalideTout();
  redirectWithFlash(
    "/admin/membres?statut=refusee",
    `Demande de ${m.nom} refusée`,
  );
}

export async function reconsidererCandidature(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "memberId");
  const m = await prisma.member.findUnique({
    where: { id },
    select: { nom: true, statut: true },
  });
  if (!m) redirectWithErreur("/admin/membres", "Demande introuvable.");
  if (m.statut !== "refusee") {
    redirectWithErreur(
      `/admin/membres/${id}`,
      "Cette demande n’est pas refusée.",
    );
  }

  await prisma.member.update({
    where: { id },
    data: { statut: "candidature" },
  });
  await journal(
    "candidature_deposee",
    "Member",
    id,
    await acteurEquipe(),
    `Demande de ${m.nom} remise à l’examen.`,
  );
  revalideTout();
  redirectWithFlash(
    `/admin/membres/${id}`,
    `Demande de ${m.nom} remise à l’examen`,
  );
}

export async function deleteMember(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "memberId");
  const m = await prisma.member.findUnique({
    where: { id },
    select: {
      ...SELECTION_DESTINATAIRE,
      video: true,
      _count: { select: { factures: true } },
    },
  });
  if (!m) redirectWithErreur("/admin/membres", "Membre introuvable.");

  const destinataire = destinataireDe(m);
  const n = m._count.factures;
  await prisma.$transaction([
    prisma.invoice.updateMany({
      where: { memberId: id },
      data: {
        destinataireNom: m.nom,
        destinataire: { ...destinataire },
      },
    }),
    prisma.user.updateMany({
      where: { memberId: id, role: "admin" },
      data: { memberId: null, contactPrincipal: false },
    }),
    prisma.member.delete({ where: { id } }),
  ]);
  await supprimerVideo(m.video);

  const factures = n
    ? ` · ${n} facture${n > 1 ? "s" : ""} conservée${n > 1 ? "s" : ""}`
    : "";
  await journal(
    "membre_supprime",
    "Member",
    id,
    await acteurEquipe(),
    `Suppression de ${m.nom} et de ses accès${factures}.`,
  );
  revalideTout();
  redirectWithFlash("/admin/membres", `${m.nom} a été supprimé${factures}`);
}

export async function renvoyerInvitation(formData: FormData) {
  const id = texte(formData, "contactId");
  const retour = retourInterne(formData, "/membre/profil");
  const { memberId } = await exigerContact(id, retour);

  const contact = await prisma.user.findUnique({
    where: { id },
    select: {
      nom: true,
      email: true,
      motDePasse: true,
      member: { select: { nom: true, type: true } },
    },
  });
  if (!contact) redirectWithErreur(retour, "Contact introuvable.");
  if (contact.motDePasse) {
    redirectWithErreur(
      retour,
      `${contact.nom} a déjà choisi son mot de passe : « Mot de passe oublié ? » sur la page de connexion, s’il l’a perdu.`,
    );
  }

  const envoyee = await inviter(
    id,
    contact.email,
    contact.nom,
    contact.member?.type === "morale" ? contact.member.nom : null,
  );
  await journal(
    "invitation_renvoyee",
    "Member",
    memberId,
    await acteurDepuis(retour),
    `Invitation renvoyée à ${contact.nom} (${contact.email})${envoyee ? "" : " · non partie"}.`,
  );
  const message = `${contact.nom} · ${suiteInvitation(envoyee, contact.email)}`;
  if (!envoyee && courrielsActifs()) redirectWithErreur(retour, message);
  redirectWithFlash(retour, message);
}
