"use server";

import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { refusAction } from "@/lib/restriction-membre";
import { fmtMoney, jourBase } from "@/lib/format";
import { urlPublique } from "@/lib/courriel";
import { minutes, origineAppelante, tentative } from "@/lib/limite";
import { envoyerAttente, envoyerBillets, lignesDe } from "@/lib/billets";
import { numeroFacture } from "@/lib/factures";
import { modesMembres } from "@/lib/reglements";
import { codeRepresentant } from "@/lib/codes-accueil";
import { estTermine } from "@/lib/presences";
import { telephoneValide } from "@/lib/accueil";
import { getCurrentUser } from "@/lib/session";
import { poserTags } from "@/lib/poser-tags";
import { placesRestantes, prixBillet } from "@/lib/billets-evenement";
import { cheminBillet, cheminEvenementPublic, dansLaChambreDuFormulaire } from "@/lib/billet-public";
import { notifierEquipe } from "@/lib/push";
import { prefixeNumeros } from "@/lib/prefixe-numeros";
import { getFuseau } from "@/lib/fuseau-chambre";
import { revalideTout, texte } from "@/lib/actions/evenements/commun";

const ALPHABET_CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

async function codeAcces(eventId: string): Promise<string> {
  const prefixe = await prefixeNumeros();
  for (;;) {
    const tirage = Array.from(
      { length: 6 },
      () => ALPHABET_CODE[randomInt(ALPHABET_CODE.length)],
    ).join("");
    const code = `${prefixe}-${eventId.slice(-4).toUpperCase()}-${tirage}`;
    const [inscription, ligne] = await Promise.all([
      prisma.registration.findUnique({ where: { code }, select: { id: true } }),
      prisma.attendee.findFirst({
        where: lignesDe(code),
        select: { id: true },
      }),
    ]);
    if (!inscription && !ligne) return code;
  }
}

const REPRESENTANTS_MAX = 10;

const ADRESSE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function coordonneesSaisies(
  formData: FormData,
  retour: string,
): { email: string; telephone: string } {
  const email = texte(formData, "email").toLowerCase().slice(0, 120);
  const telephone = texte(formData, "telephone").replace(/\s+/g, " ");
  if (!ADRESSE.test(email)) {
    redirectWithErreur(retour, "Indiquez une adresse e-mail valide.");
  }
  if (!telephoneValide(telephone)) {
    redirectWithErreur(
      retour,
      telephone
        ? `« ${telephone} » n’est pas un numéro de téléphone valide.`
        : "Indiquez un numéro de téléphone.",
    );
  }
  return { email, telephone };
}

type BilletOffert = { id: string; nom: string; prix: number; places: number | null; _count: { participants: number } };

function choisirBillet(billets: BilletOffert[], id: string, n: number, retour: string, montrerPlaces = true): BilletOffert {
  const billet = billets.find((b) => b.id === id) ?? (billets.length === 1 ? billets[0] : undefined);
  if (!billet) redirectWithErreur(retour, billets.length ? "Choisissez votre billet." : "Les inscriptions ne sont pas encore ouvertes pour cet événement.");
  const restantes = placesRestantes(billet, billet._count.participants);
  if (restantes !== null && n > restantes) {
    redirectWithErreur(
      retour,
      restantes > 0
        ? montrerPlaces
          ? `Il ne reste que ${restantes} place${restantes > 1 ? "s" : ""} en billet « ${billet.nom} ».`
          : `Plus assez de places en billet « ${billet.nom} ».`
        : `Le billet « ${billet.nom} » est complet : choisissez-en un autre.`,
    );
  }
  return billet;
}

export async function registerForEvent(formData: FormData) {
  const eventId = texte(formData, "eventId");
  const fiche = `/membre/evenements/${eventId}`;
  const user = await getCurrentUser("membre");
  if (!user.memberId) {
    redirectWithErreur(fiche, "Aucun membre rattaché à ce compte.");
  }
  const refus = await refusAction(user.memberId, "Les inscriptions sont réservées aux membres à jour de cotisation.");
  if (refus) redirectWithErreur(fiche, refus);

  const [event, membre] = await Promise.all([
    prisma.event.findUnique({
      where: { id: eventId },
      include: {
        _count: { select: { participants: true } },
        billets: { where: { public: false }, orderBy: { ordre: "asc" }, select: { id: true, nom: true, prix: true, places: true, _count: { select: { participants: true } } } },
      },
    }),
    prisma.member.findUnique({
      where: { id: user.memberId },
      select: { nom: true },
    }),
  ]);
  if (!event || !membre) {
    redirectWithErreur("/membre/evenements", "Événement introuvable.");
  }

  const deja = await prisma.registration.findUnique({
    where: { eventId_memberId: { eventId, memberId: user.memberId } },
  });
  if (deja)
    redirectWithErreur(fiche, "Vous êtes déjà inscrit à cet événement.");

  const { email, telephone } = coordonneesSaisies(formData, fiche);

  const choisis = [...new Set(formData.getAll("representant").map(String))];
  const representants = await prisma.user.findMany({
    where: { id: { in: choisis }, memberId: user.memberId },
    orderBy: [{ contactPrincipal: "desc" }, { createdAt: "asc" }],
    select: { nom: true, email: true },
  });
  if (!representants.length) {
    redirectWithErreur(fiche, "Choisissez au moins un représentant.");
  }
  if (representants.length > REPRESENTANTS_MAX) {
    redirectWithErreur(
      fiche,
      `${REPRESENTANTS_MAX} représentants au plus par entreprise.`,
    );
  }

  const restantes = event.cap - event._count.participants;
  if (representants.length > restantes) {
    redirectWithErreur(
      fiche,
      restantes > 0
        ? `Il ne reste que ${restantes} place${restantes > 1 ? "s" : ""} : choisissez moins de représentants.`
        : "Cet événement est complet.",
    );
  }

  const n = representants.length;
  const billet = choisirBillet(event.billets, texte(formData, "billet"), n, fiche);
  const code = await codeAcces(eventId);
  const parPersonne = billet.prix;
  const payant = parPersonne > 0;
  const total = parPersonne * n;

  const ecritures: Prisma.PrismaPromise<unknown>[] = [
    prisma.registration.create({
      data: { eventId, memberId: user.memberId, code },
    }),
    prisma.attendee.createMany({
      data: representants.map((r, i) => ({
        eventId,
        nom: r.nom,
        entreprise: membre.nom,
        email,
        telephone,
        statut: payant ? ("a_valider" as const) : ("confirme" as const),
        code: codeRepresentant(code, i),
        billetId: billet.id,
        billetNom: billet.nom,
        montant: parPersonne,
      })),
    }),
  ];

  if (payant) {
    const date = jourBase();
    ecritures.push(
      prisma.invoice.create({
        data: {
          numero: await numeroFacture(date),
          date,
          objet: `Participation — ${event.titre}${event.billets.length > 1 ? ` · ${billet.nom}` : ""}${n > 1 ? ` (${n} personnes)` : ""}`,
          montant: total,
          statut: "envoyee",
          memberId: user.memberId,
          eventId,
        },
        select: { id: true },
      }),
    );
  }

  const ecrit = await prisma.$transaction(ecritures);
  await poserTags([user.memberId], event.etiquettes);
  const facture = payant
    ? (ecrit[ecrit.length - 1] as { id: string })
    : null;

  const participants = representants.map((r, i) => ({
    nom: r.nom,
    code: codeRepresentant(code, i),
  }));
  const lien = await urlPublique(fiche);
  if (payant) {
    envoyerAttente(event, participants, email, lien, fmtMoney(total));
  } else {
    envoyerBillets(event, participants, email, lien);
  }
  after(() =>
    notifierEquipe({
      titre: `Inscription : ${event.titre}`,
      corps: `${membre.nom} · ${n} représentant${n > 1 ? "s" : ""}${payant ? ` · ${fmtMoney(total)} à régler` : ""}`,
      url: `/admin/evenements/${eventId}`,
    }),
  );

  revalideTout();

  if (facture && (await modesMembres()).length) {
    redirectWithFlash(
      `${fiche}?regler=${facture.id}`,
      `Inscription enregistrée · ${n} représentant${n > 1 ? "s" : ""} · choisissez votre moyen de paiement`,
    );
  }

  redirectWithFlash(
    fiche,
    payant
      ? `Inscription enregistrée · ${n} représentant${n > 1 ? "s" : ""} · facture générée · billets envoyés dès validation du règlement`
      : `Inscription confirmée · ${n} représentant${n > 1 ? "s" : ""} · billets envoyés à ${email}`,
  );
}

const INSCRIPTIONS_PUBLIQUES_PAR_HEURE = 10;

export async function inscriptionPublique(formData: FormData) {
  return dansLaChambreDuFormulaire(formData, (slug) => inscrireVisiteur(formData, slug));
}

async function inscrireVisiteur(formData: FormData, slug: string) {
  const eventId = texte(formData, "eventId");
  const fiche = cheminEvenementPublic(slug, eventId);

  const attente = tentative(
    `inscription-publique:${await origineAppelante()}`,
    INSCRIPTIONS_PUBLIQUES_PAR_HEURE,
    60 * 60 * 1000,
  );
  if (attente) {
    redirectWithErreur(
      fiche,
      `Trop d’inscriptions depuis cet appareil. Réessayez dans ${minutes(attente)} minute${minutes(attente) > 1 ? "s" : ""}.`,
    );
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      _count: { select: { participants: true } },
      billets: { where: { public: true }, orderBy: { ordre: "asc" }, select: { id: true, nom: true, prix: true, places: true, _count: { select: { participants: true } } } },
    },
  });
  if (!event?.public) {
    redirectWithErreur(`/c/${slug}/evenements`, "Événement introuvable.");
  }
  if (estTermine(event, await getFuseau())) {
    redirectWithErreur(fiche, "Cet événement est terminé.");
  }

  const entreprise = texte(formData, "entreprise")
    .replace(/\s+/g, " ")
    .slice(0, 120);
  const fonction = texte(formData, "fonction").replace(/\s+/g, " ").slice(0, 80);
  const noms = [
    ...new Set(
      formData
        .getAll("representant")
        .map((v) => String(v).replace(/\s+/g, " ").trim().slice(0, 80))
        .filter(Boolean),
    ),
  ];
  if (!entreprise) {
    redirectWithErreur(
      fiche,
      "Indiquez le nom de l’entreprise (ou N/A si vous venez à titre personnel).",
    );
  }
  if (!noms.length) {
    redirectWithErreur(fiche, "Indiquez le nom d’au moins un représentant.");
  }
  if (!fonction) {
    redirectWithErreur(fiche, "Indiquez votre fonction.");
  }
  if (noms.length > REPRESENTANTS_MAX) {
    redirectWithErreur(
      fiche,
      `${REPRESENTANTS_MAX} représentants au plus par inscription.`,
    );
  }
  const { email, telephone } = coordonneesSaisies(formData, fiche);

  const restantes = event.cap - event._count.participants;
  if (noms.length > restantes) {
    redirectWithErreur(
      fiche,
      restantes > 0
        ? event.placesPubliques
          ? `Il ne reste que ${restantes} place${restantes > 1 ? "s" : ""} : inscrivez moins de représentants.`
          : "Plus assez de places : inscrivez moins de représentants."
        : "Cet événement est complet.",
    );
  }

  const deja = await prisma.attendee.findFirst({
    where: {
      eventId,
      email: { equals: email, mode: "insensitive" },
      code: { not: null },
    },
    select: { code: true },
  });
  if (deja) {
    redirectWithErreur(
      fiche,
      `${email} est déjà inscrite à cet événement : l’e-mail de confirmation contient vos billets.`,
    );
  }

  const n = noms.length;
  const billet = choisirBillet(event.billets, texte(formData, "billet"), n, fiche, event.placesPubliques);
  const code = await codeAcces(eventId);
  const parPersonne = billet.prix;
  const aRegler = parPersonne > 0 ? fmtMoney(parPersonne * n) : null;
  await prisma.$transaction([
    prisma.attendee.createMany({
      data: noms.map((nom, i) => ({
        eventId,
        nom,
        entreprise,
        fonction,
        email,
        telephone,
        statut: aRegler ? ("a_valider" as const) : ("confirme" as const),
        code: codeRepresentant(code, i),
        billetId: billet.id,
        billetNom: billet.nom,
        montant: parPersonne,
      })),
    }),
    prisma.auditLog.create({
      data: {
        action: "inscription_publique",
        entite: "Event",
        entiteId: eventId,
        acteur: noms[0],
        detail: `« ${event.titre} » · billet ${billet.nom} (${prixBillet(billet.prix)}) · ${entreprise} · ${n} personne${n > 1 ? "s" : ""} · ${email} · ${telephone}${aRegler ? ` · ${aRegler} à régler` : ""}.`,
      },
    }),
  ]);

  const lien = await urlPublique(cheminBillet(slug, eventId, { code }));
  const participants = noms.map((nom, i) => ({
    nom,
    code: codeRepresentant(code, i),
  }));
  if (aRegler) {
    envoyerAttente(event, participants, email, lien, aRegler);
  } else {
    envoyerBillets(event, participants, email, lien);
  }
  after(() =>
    notifierEquipe({
      titre: `Inscription publique : ${event.titre}`,
      corps: `${entreprise} · ${n} personne${n > 1 ? "s" : ""}${aRegler ? ` · ${aRegler} à régler` : ""}`,
      url: `/admin/evenements/${eventId}`,
    }),
  );

  revalideTout();
  redirect(cheminBillet(slug, eventId, { code }));
}

export async function cancelRegistration(formData: FormData) {
  const eventId = texte(formData, "eventId");
  const user = await getCurrentUser("membre");
  if (!user.memberId)
    redirectWithErreur("/membre/evenements", "Aucun membre rattaché.");

  const membre = await prisma.member.findUnique({
    where: { id: user.memberId },
    select: { nom: true },
  });

  const inscription = await prisma.registration.findUnique({
    where: { eventId_memberId: { eventId, memberId: user.memberId } },
    select: { code: true },
  });
  await prisma.registration.deleteMany({
    where: { eventId, memberId: user.memberId },
  });
  await prisma.attendee.deleteMany({
    where: {
      eventId,
      OR: [
        ...(inscription ? [lignesDe(inscription.code)] : []),
        { entreprise: membre?.nom, statut: "confirme", code: null },
      ],
    },
  });

  revalideTout();
  redirectWithFlash(`/membre/evenements/${eventId}`, "Inscription annulée");
}
