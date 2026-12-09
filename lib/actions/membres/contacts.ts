"use server";

import { prisma } from "@/lib/db";
import { courrielsActifs } from "@/lib/courriel";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { enregistrerImage, ImageRefusee } from "@/lib/uploads";
import { exigerContact, exigerFiche } from "@/lib/autorisations";
import { acteurDepuis, inviter, journal, retourInterne, revalideTout, suiteInvitation, texte } from "@/lib/actions/membres/commun";

export async function addContact(formData: FormData) {
  const retour = retourInterne(formData, "/membre/profil");
  const { memberId } = await exigerFiche(texte(formData, "memberId"), retour);
  const nom = texte(formData, "nom");
  const email = texte(formData, "email").toLowerCase();

  if (!nom || !email) {
    redirectWithErreur(retour, "Nom et courriel sont obligatoires.");
  }

  const occupe = await prisma.user.findFirst({ where: { email }, select: { id: true } });
  if (occupe) {
    redirectWithErreur(
      retour,
      `Le courriel ${email} est déjà rattaché à un contact.`,
    );
  }

  const principal = formData.get("principal") === "on";

  let photo: string | null = null;
  try {
    photo = await enregistrerImage(formData.get("photo"), {
      prefixe: `contact-${memberId}`,
      largeur: 400,
    });
  } catch (e) {
    if (e instanceof ImageRefusee) redirectWithErreur(retour, e.message);
    throw e;
  }

  const cree = await prisma.$transaction(async (tx) => {
    if (principal) {
      await tx.user.updateMany({
        where: { memberId },
        data: { contactPrincipal: false },
      });
    }
    return tx.user.create({
      data: {
        memberId,
        role: "membre",
        nom,
        fonction: texte(formData, "fonction") || "Contact",
        email,
        tel: texte(formData, "tel") || null,
        photo,
        contactPrincipal: principal,
      },
    });
  });

  const entreprise = await prisma.member.findUnique({
    where: { id: memberId },
    select: { nom: true, type: true },
  });
  const invite = await inviter(
    cree.id,
    email,
    nom,
    entreprise?.type === "morale" ? entreprise.nom : null,
  );

  await journal(
    "contact_ajoute",
    "Member",
    memberId,
    await acteurDepuis(retour),
    `Ajout du contact ${nom} (${email}), invité à choisir son mot de passe.`,
  );
  revalideTout();
  const message = `${nom} a été ajouté aux contacts · ${suiteInvitation(invite, email)}`;
  if (!invite && courrielsActifs()) redirectWithErreur(retour, message);
  redirectWithFlash(retour, message);
}

export async function removeContact(formData: FormData) {
  const id = texte(formData, "contactId");
  const retour = retourInterne(formData, "/membre/profil");
  await exigerContact(id, retour);

  const contact = await prisma.user.findUnique({ where: { id } });
  if (!contact?.memberId) redirectWithErreur(retour, "Contact introuvable.");

  const reste = await prisma.user.count({
    where: { memberId: contact.memberId, role: "membre" },
  });
  if (reste <= 1) {
    redirectWithErreur(
      retour,
      "Une entreprise doit garder au moins un contact.",
    );
  }

  await prisma.user.delete({ where: { id } });

  if (contact.contactPrincipal) {
    const suivant = await prisma.user.findFirst({
      where: { memberId: contact.memberId, role: "membre" },
      orderBy: { createdAt: "asc" },
    });
    if (suivant) {
      await prisma.user.update({
        where: { id: suivant.id },
        data: { contactPrincipal: true },
      });
    }
  }

  await journal(
    "contact_retire",
    "Member",
    contact.memberId,
    await acteurDepuis(retour),
    `Retrait du contact ${contact.nom} (${contact.email}).`,
  );
  revalideTout();
  redirectWithFlash(retour, `${contact.nom} a été retiré des contacts.`);
}

export async function updateContact(formData: FormData) {
  const id = texte(formData, "contactId");
  const retour = retourInterne(formData, "/membre/profil");
  await exigerContact(id, retour);
  const email = texte(formData, "email").toLowerCase();
  const nom = texte(formData, "nom");

  const actuel = await prisma.user.findUnique({ where: { id } });
  if (!actuel) redirectWithErreur(retour, "Contact introuvable.");
  if (!nom || !email) {
    redirectWithErreur(retour, "Nom et courriel sont obligatoires.");
  }

  const occupe = await prisma.user.findFirst({
    where: { email, id: { not: id } },
    select: { id: true },
  });
  if (occupe) {
    redirectWithErreur(
      retour,
      `Le courriel ${email} est déjà rattaché à un contact.`,
    );
  }

  let photo: string | null = null;
  try {
    photo = await enregistrerImage(formData.get("photo"), {
      prefixe: `contact-${actuel.memberId ?? id}`,
      largeur: 400,
    });
  } catch (e) {
    if (e instanceof ImageRefusee) redirectWithErreur(retour, e.message);
    throw e;
  }

  const principal = formData.get("principal") === "on";

  await prisma.$transaction(async (tx) => {
    if (principal && actuel.memberId) {
      await tx.user.updateMany({
        where: { memberId: actuel.memberId, id: { not: id } },
        data: { contactPrincipal: false },
      });
    }
    await tx.user.update({
      where: { id },
      data: {
        nom,
        fonction: texte(formData, "fonction") || "Contact",
        email,
        tel: texte(formData, "tel") || null,
        photo: photo ?? actuel.photo,
        contactPrincipal: principal || actuel.contactPrincipal,
      },
    });
  });

  revalideTout();
  redirectWithFlash(retour, `${nom} a été mis à jour.`);
}
