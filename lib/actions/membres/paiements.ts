"use server";

import { prisma } from "@/lib/db";
import { courrielsActifs, envoyerCourriel, urlPublique } from "@/lib/courriel";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { numeroFacture } from "@/lib/factures";
import { cotisationEnLigne, factureCotisationOuverte, OBJET_ADHESION, OBJET_RENOUVELLEMENT, ouvrirFactureCotisation } from "@/lib/cotisation";
import { relancerFactureMembre } from "@/lib/relance-facture";
import { jourBase, jourSaisi } from "@/lib/format";
import { fmtCotisation, fmtMontant, libelleFormule, type Devise } from "@/lib/membership";
import { formuleProposee, SELECT_FORMULE } from "@/lib/formules";
import { courrielRelanceCotisation } from "@/lib/modeles-courriels";
import { exigerEquipe } from "@/lib/autorisations";
import { after } from "next/server";
import { notifierMembre } from "@/lib/push";
import { acteurEquipe, journal, retourInterne, revalideTout, texte } from "@/lib/actions/membres/commun";

async function contactDe(memberId: string) {
  return prisma.user.findFirst({
    where: { memberId, role: "membre" },
    orderBy: [{ contactPrincipal: "desc" }, { createdAt: "asc" }],
    select: { nom: true, email: true },
  });
}

export async function modifierExceptionRetard(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "memberId");
  const retour = `/admin/membres/${id}`;
  const jamaisRestreint = formData.get("jamaisRestreint") === "on";

  const avant = await prisma.member.findUnique({
    where: { id },
    select: { nom: true, jamaisRestreint: true },
  });
  if (!avant) redirectWithErreur("/admin/membres", "Membre introuvable.");
  if (avant.jamaisRestreint === jamaisRestreint) {
    redirectWithFlash(retour, "Restriction inchangée");
  }

  await prisma.member.update({ where: { id }, data: { jamaisRestreint } });
  await journal(
    "exception_retard_modifiee",
    "Member",
    id,
    await acteurEquipe(),
    `${avant.nom} · ${jamaisRestreint ? "jamais restreint en cas de retard" : "restreint selon les paramètres de la Chambre"}.`,
  );
  revalideTout();
  redirectWithFlash(
    retour,
    jamaisRestreint
      ? `${avant.nom} ne sera jamais restreint pour retard de cotisation`
      : `${avant.nom} suit de nouveau les délais de la Chambre`,
  );
}

export async function registerPayment(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "memberId");
  const mode = texte(formData, "mode") || "Espèces";
  const dateSaisie = texte(formData, "date");
  const date = jourBase(jourSaisi(dateSaisie) ?? undefined);
  const note = texte(formData, "note");

  const avant = await prisma.member.findUnique({
    where: { id },
    select: { nom: true, paiementNote: true, formule: SELECT_FORMULE },
  });
  if (!avant) redirectWithErreur("/admin/membres", "Membre introuvable.");

  const nouvelle = avant.formule ? null : await formuleProposee(texte(formData, "formuleId"));
  const tarif = avant.formule ?? nouvelle;
  if (!tarif) {
    redirectWithErreur(
      retourInterne(formData, `/admin/membres/${id}`),
      "Choisissez la formule de ce membre : c’est elle qui donne le montant et la devise.",
    );
  }
  const montant = Number(formData.get("montant")) || tarif.montant;
  const devise: Devise = tarif.devise;

  const premier = !avant.paiementNote;
  const ouverte = await factureCotisationOuverte(id);
  const numero = ouverte?.numero ?? (await numeroFacture(date));

  await prisma.$transaction([
    prisma.member.update({
      where: { id },
      data: {
        statut: "a_jour",
        retardDepuis: null,
        ...(nouvelle ? { formuleId: nouvelle.id } : {}),
        ...(premier ? { adhesion: date } : {}),
        paiementNote: `Payé par ${mode.toLowerCase()} · ${fmtMontant(montant, devise)} · le ${date.toLocaleDateString("fr-FR", { timeZone: "UTC" })}${note ? ` · ${note}` : ""}`,
      },
    }),
    ouverte
      ? prisma.invoice.update({
          where: { id: ouverte.id },
          data: { montant, devise, statut: "payee", payeeLe: date },
        })
      : prisma.invoice.create({
          data: {
            numero,
            date,
            objet: premier ? OBJET_ADHESION : OBJET_RENOUVELLEMENT,
            montant,
            devise,
            statut: "payee",
            payeeLe: date,
            memberId: id,
          },
        }),
    prisma.auditLog.create({
      data: {
        action: "paiement_enregistre",
        entite: "Invoice",
        entiteId: numero,
        acteur: await acteurEquipe(),
        detail: `${fmtMontant(montant, devise)} par ${mode} pour ${avant.nom}.`,
      },
    }),
  ]);

  after(() =>
    notifierMembre(id, {
      titre: premier
        ? "Bienvenue : votre adhésion est active"
        : "Cotisation enregistrée",
      corps: `Facture ${numero} · ${fmtMontant(montant, devise)} · merci !`,
      url: "/membre/cotisations",
    }),
  );

  revalideTout();
  redirectWithFlash(
    retourInterne(formData, `/admin/membres/${id}`),
    `${premier ? "Adhésion activée" : "Paiement enregistré"} pour ${avant.nom} · facture ${numero} ${ouverte ? "réglée" : "générée"}`,
  );
}

export async function sendReminder(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "memberId");
  const fiche = `/admin/membres/${id}`;
  const m = await prisma.member.findUnique({
    where: { id },
    select: { nom: true, formule: SELECT_FORMULE, retardDepuis: true },
  });
  if (!m) redirectWithErreur("/admin/membres", "Membre introuvable.");
  const acteur = await acteurEquipe();
  const facture = (await factureCotisationOuverte(id)) ?? (await ouvrirFactureCotisation(id, { acteur, motif: "émise pour la relance" }));
  if (facture) {
    const resultat = await relancerFactureMembre(facture.id, acteur);
    if (!resultat.ok) redirectWithErreur(fiche, resultat.erreur);
    revalideTout();
    redirectWithFlash(fiche, resultat.message);
  }
  const contact = await contactDe(id);
  if (!contact) {
    redirectWithErreur(
      fiche,
      `${m.nom} n’a aucun contact à qui écrire : ajoutez-en un d’abord.`,
    );
  }

  const retardJours = m.retardDepuis
    ? Math.max(
        0,
        Math.floor(
          (jourBase().getTime() - m.retardDepuis.getTime()) / 86_400_000,
        ),
      )
    : null;
  const envoye = await envoyerCourriel(
    courrielRelanceCotisation(contact.email, {
      nom: contact.nom,
      entreprise: m.nom,
      formule: m.formule ? libelleFormule(m.formule) : null,
      montant: m.formule ? fmtCotisation(m.formule) : null,
      retardJours: retardJours || null,
      enLigne: await cotisationEnLigne(m.formule),
      lien: await urlPublique("/membre/cotisations"),
    }),
  );
  if (!envoye) {
    redirectWithErreur(
      fiche,
      courrielsActifs()
        ? `La relance n’a pas pu partir vers ${contact.email}. Réessayez plus tard.`
        : "L’envoi d’e-mails n’est pas encore configuré (variables SMTP de Brevo) : aucune relance n’est partie.",
    );
  }

  await journal(
    "relance_envoyee",
    "Member",
    id,
    await acteurEquipe(),
    `Relance de cotisation envoyée à ${contact.email}.`,
  );
  revalideTout();
  redirectWithFlash(fiche, `Relance envoyée à ${contact.email}`);
}
