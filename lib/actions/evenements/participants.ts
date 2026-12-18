"use server";

import { after } from "next/server";
import { prisma } from "@/lib/db";
import type { MemberStatus } from "@/lib/types";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { urlPublique } from "@/lib/courriel";
import { envoyerBillets, lignesDe } from "@/lib/billets";
import { codeInscription, extraireCode } from "@/lib/codes-accueil";
import { estTermine } from "@/lib/presences";
import { exigerEquipe } from "@/lib/autorisations";
import { getCurrentUser } from "@/lib/session";
import { lienBillet } from "@/lib/billet-public";
import { notifierMembre } from "@/lib/push";
import { getFuseau } from "@/lib/fuseau-chambre";
import { acteurEquipe, pageEvenement, revalideTout, texte } from "@/lib/actions/evenements/commun";

function retourListe(fd: FormData, eventId: string, onglet?: string): string {
  const base = pageEvenement(eventId);
  const r = texte(fd, "retour");
  if (r === base || r.startsWith(`${base}?`)) return r;
  const q = new URLSearchParams({ vue: "inscrits" });
  if (onglet && onglet !== "tous") q.set("onglet", onglet);
  return `${base}?${q}`;
}

export async function validerInscription(formData: FormData) {
  await exigerEquipe();
  const attendeeId = texte(formData, "attendeeId");
  const eventId = texte(formData, "eventId");
  const retour = retourListe(formData, eventId);

  const ligne = await prisma.attendee.findUnique({
    where: { id: attendeeId },
    include: { event: true },
  });
  if (!ligne || ligne.eventId !== eventId) {
    redirectWithErreur(retour, "Participant introuvable.");
  }
  if (ligne.statut !== "a_valider") {
    redirectWithErreur(
      retour,
      `L’inscription de ${ligne.nom} est déjà validée.`,
    );
  }

  const racine = ligne.code ? codeInscription(ligne.code) : null;
  const groupe = racine
    ? await prisma.attendee.findMany({
        where: { eventId, statut: "a_valider", ...lignesDe(racine) },
        orderBy: { createdAt: "asc" },
      })
    : [ligne];
  const n = groupe.length;

  await prisma.$transaction([
    prisma.attendee.updateMany({
      where: { id: { in: groupe.map((g) => g.id) } },
      data: { statut: "confirme" },
    }),
    prisma.auditLog.create({
      data: {
        action: "inscription_validee",
        entite: "Event",
        entiteId: eventId,
        acteur: await acteurEquipe(),
        detail: `« ${ligne.event.titre} » · ${ligne.entreprise} · ${n} personne${n > 1 ? "s" : ""} · ${ligne.email} · billets envoyés.`,
      },
    }),
  ]);

  const inscriptionMembre = racine
    ? await prisma.registration.findUnique({
        where: { code: racine },
        select: { id: true, memberId: true },
      })
    : null;
  const lien =
    inscriptionMembre || !racine
      ? await urlPublique(`/membre/evenements/${eventId}`)
      : await lienBillet(eventId, racine);
  const participants = groupe.flatMap((g) =>
    g.code ? [{ nom: g.nom, code: g.code }] : [],
  );
  if (participants.length && ligne.email.includes("@")) {
    envoyerBillets(ligne.event, participants, ligne.email, lien);
  }
  if (inscriptionMembre) {
    const memberId = inscriptionMembre.memberId;
    after(() =>
      notifierMembre(memberId, {
        titre: `Billets prêts : ${ligne.event.titre}`,
        corps: `Inscription validée · ${n} participant${n > 1 ? "s" : ""}`,
        url: `/membre/evenements/${eventId}`,
      }),
    );
  }

  revalideTout();
  redirectWithFlash(
    retour,
    participants.length && ligne.email.includes("@")
      ? `Inscription validée · billets envoyés à ${ligne.email}`
      : "Inscription validée",
  );
}

export async function toggleAttendance(formData: FormData) {
  await exigerEquipe();
  const attendeeId = texte(formData, "attendeeId");
  const eventId = texte(formData, "eventId");
  const retour = retourListe(formData, eventId);
  const a = await prisma.attendee.findUnique({ where: { id: attendeeId } });
  if (!a || a.eventId !== eventId) {
    redirectWithErreur(retour, "Participant introuvable.");
  }

  const demande = texte(formData, "statut");
  const statut =
    demande === "present" || demande === "absent"
      ? demande
      : a.statut === "present"
        ? "absent"
        : "present";
  await prisma.attendee.update({
    where: { id: attendeeId },
    data: {
      statut,
      presentLe: statut === "present" ? (a.presentLe ?? new Date()) : null,
    },
  });
  revalideTout();
  redirectWithFlash(
    retour,
    `${a.nom} — ${statut === "present" ? "présent" : "absent"}`,
  );
}

export interface ArriveeAccueil {
  id: string;
  representant: string;
  entreprise: string;
  email: string;
  telephone: string | null;
  code: string | null;
  presentLe: string | null;
  membre: {
    id: string;
    nom: string;
    logo: string | null;
    photo: string | null;
    type: "morale" | "physique";
    statut: MemberStatus;
    secteur: string;
    ville: string;
  } | null;
  inscrits: {
    id: string;
    nom: string;
    statut: "a_valider" | "confirme" | "present" | "absent";
  }[];
}

export type ResultatScan =
  | { etat: "present" | "deja"; code: string; arrivee: ArriveeAccueil }
  | { etat: "erreur"; code: string; message: string };

async function decrireArrivees(
  eventId: string,
  lignes: {
    id: string;
    nom: string;
    entreprise: string;
    email: string;
    telephone: string | null;
    code: string | null;
    presentLe: Date | null;
  }[],
): Promise<ArriveeAccueil[]> {
  const bases = [
    ...new Set(
      lignes.flatMap((l) => (l.code ? [codeInscription(l.code)] : [])),
    ),
  ];
  const [inscriptions, collegues] = bases.length
    ? await Promise.all([
        prisma.registration.findMany({
          where: { code: { in: bases } },
          select: {
            code: true,
            member: {
              select: {
                id: true,
                nom: true,
                logo: true,
                photo: true,
                type: true,
                statut: true,
                secteur: true,
                ville: true,
              },
            },
          },
        }),
        prisma.attendee.findMany({
          where: { eventId, OR: bases.map(lignesDe) },
          orderBy: { code: "asc" },
          select: { id: true, nom: true, statut: true, code: true },
        }),
      ])
    : [[], []];
  const membres = new Map(inscriptions.map((i) => [i.code, i.member]));

  return lignes.map((l) => {
    const base = l.code ? codeInscription(l.code) : null;
    return {
      id: l.id,
      representant: l.nom,
      entreprise: l.entreprise,
      email: l.email,
      telephone: l.telephone,
      code: l.code,
      presentLe: l.presentLe?.toISOString() ?? null,
      membre: (base && membres.get(base)) || null,
      inscrits: base
        ? collegues
            .filter((c) => c.code && codeInscription(c.code) === base)
            .map(({ id, nom, statut }) => ({ id, nom, statut }))
        : [{ id: l.id, nom: l.nom, statut: "present" as const }],
    };
  });
}

export async function historiqueAccueil(
  eventId: string,
): Promise<ArriveeAccueil[]> {
  await getCurrentUser("admin");
  const lignes = await prisma.attendee.findMany({
    where: { eventId, statut: "present" },
    orderBy: [{ presentLe: { sort: "desc", nulls: "last" } }, { nom: "asc" }],
    select: {
      id: true,
      nom: true,
      entreprise: true,
      email: true,
      telephone: true,
      code: true,
      presentLe: true,
    },
  });
  return decrireArrivees(eventId, lignes);
}

export async function pointerParCode(
  eventId: string,
  lu: string,
): Promise<ResultatScan> {
  await getCurrentUser("admin");

  const code = extraireCode(lu);
  if (!code) return { etat: "erreur", code, message: "Aucun code lu." };

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { titre: true, date: true, fin: true },
  });
  if (!event) {
    return { etat: "erreur", code, message: "Événement introuvable." };
  }
  if (estTermine(event, await getFuseau())) {
    return {
      etat: "erreur",
      code,
      message:
        "L’événement est terminé : les personnes non pointées ont été marquées absentes.",
    };
  }

  let ligne = await prisma.attendee.findUnique({ where: { code } });

  if (!ligne) {
    const inscription = await prisma.registration.findUnique({
      where: { code },
      select: {
        eventId: true,
        member: {
          select: {
            id: true,
            nom: true,
            users: {
              orderBy: [{ contactPrincipal: "desc" }, { createdAt: "asc" }],
              take: 1,
              select: { nom: true, email: true },
            },
          },
        },
      },
    });
    if (!inscription) {
      return { etat: "erreur", code, message: `Code inconnu : ${code}.` };
    }
    if (inscription.eventId !== eventId) {
      const autre = await prisma.event.findUnique({
        where: { id: inscription.eventId },
        select: { titre: true },
      });
      return {
        etat: "erreur",
        code,
        message: `Ce code est celui d’un autre événement : « ${autre?.titre ?? "?"} ».`,
      };
    }
    const libre = await prisma.attendee.findFirst({
      where: { eventId, entreprise: inscription.member.nom, code: null },
      orderBy: { createdAt: "asc" },
    });
    const contact = inscription.member.users[0];
    ligne = libre
      ? await prisma.attendee.update({
          where: { id: libre.id },
          data: { code },
        })
      : await prisma.attendee.create({
          data: {
            eventId,
            nom: contact?.nom ?? inscription.member.nom,
            entreprise: inscription.member.nom,
            email: contact?.email ?? "—",
            statut: "confirme",
            code,
          },
        });
  }

  if (ligne.eventId !== eventId) {
    const autre = await prisma.event.findUnique({
      where: { id: ligne.eventId },
      select: { titre: true },
    });
    return {
      etat: "erreur",
      code,
      message: `Ce code est celui d’un autre événement : « ${autre?.titre ?? "?"} ».`,
    };
  }

  if (ligne.statut === "a_valider") {
    return {
      etat: "erreur",
      code,
      message: `${ligne.nom} : inscription en attente de validation. Le règlement n’a pas encore été constaté.`,
    };
  }

  if (ligne.statut === "present") {
    const [arrivee] = await decrireArrivees(eventId, [ligne]);
    return { etat: "deja", code, arrivee };
  }

  const pointee = await prisma.attendee.update({
    where: { id: ligne.id },
    data: { statut: "present", presentLe: new Date() },
  });
  revalideTout();
  const [arrivee] = await decrireArrivees(eventId, [pointee]);
  return { etat: "present", code, arrivee };
}

export async function addAttendee(formData: FormData) {
  await exigerEquipe();
  const eventId = texte(formData, "eventId");
  const nom = texte(formData, "nom");
  if (!nom) {
    redirectWithErreur(
      retourListe(formData, eventId),
      "Le nom de la personne est requis.",
    );
  }

  const direct = texte(formData, "direct") === "1";
  await prisma.attendee.create({
    data: {
      eventId,
      nom,
      entreprise: texte(formData, "entreprise") || "Participant individuel",
      email: texte(formData, "email") || "—",
      statut: direct ? "present" : "confirme",
      presentLe: direct ? new Date() : null,
    },
  });

  revalideTout();
  redirectWithFlash(
    retourListe(formData, eventId, direct ? "presents" : undefined),
    direct
      ? `${nom} enregistré comme présent (arrivée directe)`
      : `${nom} inscrit à l’événement`,
  );
}

export async function retirerParticipant(formData: FormData) {
  await exigerEquipe();
  const attendeeId = texte(formData, "attendeeId");
  const eventId = texte(formData, "eventId");
  const retour = retourListe(formData, eventId);
  const a = await prisma.attendee.findUnique({ where: { id: attendeeId } });
  if (!a || a.eventId !== eventId) {
    redirectWithErreur(retour, "Participant introuvable.");
  }
  await prisma.attendee.delete({ where: { id: attendeeId } });
  revalideTout();
  redirectWithFlash(retour, `${a.nom} retiré de la liste`);
}

// Renvoie son QR code à une personne inscrite. Le lien vers la page des billets ne part qu'à
// l'acheteur (ou à l'espace membre) : il montre toute l'inscription.
export async function renvoyerBillet(formData: FormData) {
  await exigerEquipe();
  const attendeeId = texte(formData, "attendeeId");
  const eventId = texte(formData, "eventId");
  const retour = retourListe(formData, eventId);
  const a = await prisma.attendee.findUnique({
    where: { id: attendeeId },
    include: { event: true },
  });
  if (!a || a.eventId !== eventId || a.statut === "a_valider") {
    redirectWithErreur(retour, "Participant introuvable.");
  }
  if (!a.code) redirectWithErreur(retour, `${a.nom} n’a pas de QR code.`);
  if (!a.email.includes("@")) {
    redirectWithErreur(retour, `${a.nom} n’a pas d’adresse e-mail.`);
  }

  const base = codeInscription(a.code);
  const membre = await prisma.registration.findFirst({
    where: { eventId, code: base },
    select: { id: true },
  });
  const lien = membre
    ? await urlPublique(`/membre/evenements/${eventId}`)
    : a.code === base
      ? await lienBillet(eventId, base)
      : undefined;
  envoyerBillets(a.event, [{ nom: a.nom, code: a.code }], a.email, lien);
  redirectWithFlash(retour, `QR code renvoyé à ${a.email}`);
}

// Change le type de billet (Standard, VIP…). Le montant enregistré à l'inscription ne bouge
// pas : une différence de prix se règle à part.
export async function changerBillet(formData: FormData) {
  await exigerEquipe();
  const attendeeId = texte(formData, "attendeeId");
  const eventId = texte(formData, "eventId");
  const retour = retourListe(formData, eventId);
  const a = await prisma.attendee.findUnique({
    where: { id: attendeeId },
    include: { event: { select: { titre: true } } },
  });
  if (!a || a.eventId !== eventId || a.statut === "a_valider") {
    redirectWithErreur(retour, "Participant introuvable.");
  }
  const billet = await prisma.billetEvenement.findFirst({
    where: { id: texte(formData, "billet"), eventId },
    select: { id: true, nom: true, places: true, _count: { select: { participants: true } } },
  });
  if (!billet) redirectWithErreur(retour, "Choisissez le billet.");
  if (billet.id === a.billetId) redirectWithFlash(retour, "Billet inchangé");
  if (billet.places !== null && billet._count.participants >= billet.places) {
    redirectWithErreur(retour, `Le billet « ${billet.nom} » est complet.`);
  }

  await prisma.$transaction([
    prisma.attendee.update({
      where: { id: a.id },
      data: { billetId: billet.id, billetNom: billet.nom },
    }),
    prisma.auditLog.create({
      data: {
        action: "billet_modifie",
        entite: "Event",
        entiteId: eventId,
        acteur: await acteurEquipe(),
        detail: `« ${a.event.titre} » · ${a.nom} · ${a.billetNom ?? "sans billet"} → ${billet.nom}.`,
      },
    }),
  ]);
  revalideTout();
  redirectWithFlash(retour, `${a.nom} : billet « ${billet.nom} »`);
}
