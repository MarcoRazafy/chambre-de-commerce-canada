"use server";

import { after } from "next/server";
import { prisma } from "@/lib/db";
import { EVENT_FORMAT_DB, toISODate } from "@/lib/enums";
import { estHeure, estJourISO } from "@/lib/agenda";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { fmtDate, jourBase } from "@/lib/format";
import { exigerEquipe } from "@/lib/autorisations";
import { enregistrerImage, ImageRefusee } from "@/lib/uploads";
import { INTERVENANTS_MAX, lireIntervenants } from "@/lib/intervenants";
import { poserTags } from "@/lib/poser-tags";
import { lireTags } from "@/lib/tags";
import { LONGUEUR_MAX, nettoyerTexteEnrichi } from "@/lib/texte-enrichi";
import { couleur } from "@/lib/couleurs";
import { lireBilletsSaisis, prixLePlusBas, type BilletSaisi } from "@/lib/billets-evenement";
import type { EventFormat } from "@/lib/types";
import { notifierTousLesMembres } from "@/lib/push";
import { acteurEquipe, pageEvenement, revalideTout, texte } from "@/lib/actions/evenements/commun";

async function synchroniserBillets(tx: { billetEvenement: typeof prisma.billetEvenement }, eventId: string, estPublic: boolean, saisis: BilletSaisi[]) {
  const existants = new Set(
    (await tx.billetEvenement.findMany({ where: { eventId, public: estPublic }, select: { id: true } })).map((b) => b.id),
  );
  const gardes = saisis.filter((b) => b.id && existants.has(b.id)).map((b) => b.id!);
  await tx.billetEvenement.deleteMany({ where: { eventId, public: estPublic, id: { notIn: gardes } } });
  for (const b of saisis) {
    const data = { nom: b.nom, prix: b.prix, places: b.places, ordre: b.ordre };
    if (b.id && existants.has(b.id)) await tx.billetEvenement.update({ where: { id: b.id }, data });
    else await tx.billetEvenement.create({ data: { ...data, eventId, public: estPublic } });
  }
}

export async function saveEvent(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "eventId");
  const retour = id
    ? `/admin/evenements/${id}/modifier`
    : "/admin/evenements/nouveau";

  const titre = texte(formData, "titre");
  const jour = texte(formData, "date");
  const cap = Math.round(Number(formData.get("cap")));
  const estPublic = texte(formData, "diffusion") !== "plateforme";
  const billetsMembres = lireBilletsSaisis(formData, "membres");
  if (typeof billetsMembres === "string") redirectWithErreur(retour, billetsMembres);
  const billetsPublic = estPublic ? lireBilletsSaisis(formData, "public") : [];
  if (typeof billetsPublic === "string") redirectWithErreur(retour, billetsPublic);
  const prix = prixLePlusBas(billetsMembres);
  const payant = prix > 0;
  const prixPublic = prixLePlusBas(billetsPublic);

  const debut = texte(formData, "debut") || null;
  const fin = texte(formData, "fin") || null;

  if (!titre) redirectWithErreur(retour, "Le titre est obligatoire.");
  if (!estJourISO(jour)) {
    redirectWithErreur(retour, "Indiquez la date de l’événement.");
  }
  if ((debut && !estHeure(debut)) || (fin && !estHeure(fin))) {
    redirectWithErreur(retour, "Les heures s’écrivent HH:MM.");
  }
  if (fin && !debut) {
    redirectWithErreur(retour, "Indiquez l’heure de début avant celle de fin.");
  }
  if (debut && fin && fin <= debut) {
    redirectWithErreur(retour, "L’heure de fin doit suivre celle du début.");
  }
  if (!Number.isFinite(cap) || cap < 1) {
    redirectWithErreur(retour, "La capacité doit être d’au moins une place.");
  }

  const presentation = nettoyerTexteEnrichi(texte(formData, "desc"));
  if (presentation.length > LONGUEUR_MAX) redirectWithErreur(retour, "La présentation est trop longue.");

  let photo: string | null = null;
  try {
    photo = await enregistrerImage(formData.get("photo"), {
      prefixe: "evenement",
      largeur: 1600,
    });
  } catch (e) {
    if (e instanceof ImageRefusee) redirectWithErreur(retour, e.message);
    throw e;
  }

  const noms = formData.getAll("intervenantNom").map(String);
  const nouvelles: (string | null)[] = [];
  let gardes = 0;
  for (let i = 0; i < noms.length; i++) {
    if (!noms[i].trim() || gardes >= INTERVENANTS_MAX) {
      nouvelles.push(null);
      continue;
    }
    gardes++;
    try {
      nouvelles.push(
        await enregistrerImage(formData.get(`intervenantPhoto-${i}`), {
          prefixe: "intervenant",
          largeur: 600,
        }),
      );
    } catch (e) {
      if (e instanceof ImageRefusee) {
        redirectWithErreur(retour, `Photo de ${noms[i].trim()} : ${e.message}`);
      }
      throw e;
    }
  }
  const intervenants = lireIntervenants({
    noms,
    fonctions: formData.getAll("intervenantFonction").map(String),
    entreprises: formData.getAll("intervenantEntreprise").map(String),
    bios: formData.getAll("intervenantBio").map(String),
    actuelles: formData.getAll("intervenantPhotoActuelle").map(String),
    nouvelles,
    retirees: noms.map((_, i) => texte(formData, `intervenantRetirer-${i}`) === "1"),
  });

  const heures = formData.getAll("etapeHeure").map(String);
  const titres = formData.getAll("etapeTitre").map(String);
  const details = formData.getAll("etapeDetail").map(String);
  const programme = titres
    .map((t, i) => ({
      heure: (heures[i] ?? "").trim(),
      titre: t.trim(),
      detail: (details[i] ?? "").trim() || null,
    }))
    .filter((e) => e.titre)
    .map((e, ordre) => ({ ...e, ordre }));

  const data = {
    titre,
    date: jourBase(jour),
    debut,
    fin,
    lieu: texte(formData, "lieu") || "Antananarivo",
    format:
      EVENT_FORMAT_DB[
        (texte(formData, "format") || "Présentiel") as EventFormat
      ] ?? "presentiel",
    cap,
    payant,
    prix,
    public: estPublic,
    prixPublic,
    desc: presentation || "Détails à venir.",
    pourQui: texte(formData, "pourQui") || null,
    etiquettes: lireTags(formData.getAll("etiquettes")),
    ...(formData.has("couleurHaut")
      ? {
          couleurHaut: couleur(texte(formData, "couleurHaut")),
          couleurPied: couleur(texte(formData, "couleurPied")),
          couleurPied2: couleur(texte(formData, "couleurPied")) ? couleur(texte(formData, "couleurPied2")) : null,
        }
      : {}),
  };
  const retirerPhoto = texte(formData, "retirerPhoto") === "1";

  const e = await prisma.$transaction(async (tx) => {
    const ev = id
      ? await tx.event.update({
          where: { id },
          data: {
            ...data,
            ...(photo ? { photo } : retirerPhoto ? { photo: null } : {}),
          },
        })
      : await tx.event.create({ data: { ...data, photo } });
    await tx.eventAgenda.deleteMany({ where: { eventId: ev.id } });
    if (programme.length) {
      await tx.eventAgenda.createMany({
        data: programme.map((etape) => ({ ...etape, eventId: ev.id })),
      });
    }
    await tx.eventIntervenant.deleteMany({ where: { eventId: ev.id } });
    if (intervenants.length) {
      await tx.eventIntervenant.createMany({
        data: intervenants.map((p) => ({ ...p, eventId: ev.id })),
      });
    }
    await synchroniserBillets(tx, ev.id, false, billetsMembres);
    if (estPublic) await synchroniserBillets(tx, ev.id, true, billetsPublic);
    return ev;
  });

  const inscrites = data.etiquettes.length
    ? (await prisma.registration.findMany({ where: { eventId: e.id }, select: { memberId: true } })).map((r) => r.memberId)
    : [];
  const taguees = await poserTags(inscrites, data.etiquettes);

  await prisma.auditLog.create({
    data: {
      action: id ? "evenement_modifie" : "evenement_cree",
      entite: "Event",
      entiteId: e.id,
      acteur: await acteurEquipe(),
      detail: `« ${e.titre} » · ${e.date.toLocaleDateString("fr-FR", { timeZone: "UTC" })} · ${e.lieu} · ${e.public ? "plateforme et page publique" : "plateforme uniquement"}.`,
    },
  });

  if (!id) {
    after(() =>
      notifierTousLesMembres({
        titre: "Nouvel événement",
        corps: `${e.titre} · ${fmtDate(toISODate(e.date), { day: "numeric", month: "long" })} · ${e.lieu}`,
        url: `/membre/evenements/${e.id}`,
      }),
    );
  }

  revalideTout();
  redirectWithFlash(
    pageEvenement(e.id),
    id
      ? `« ${e.titre} » mis à jour${taguees ? ` · tags posés sur ${taguees} entreprise${taguees > 1 ? "s" : ""} inscrite${taguees > 1 ? "s" : ""}` : ""}`
      : `« ${e.titre} » créé · ${e.public ? "publié sur la plateforme et la page publique" : "publié sur la plateforme"}`,
  );
}

export async function deleteEvent(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "eventId");
  const e = await prisma.event.findUnique({
    where: { id },
    select: { titre: true, _count: { select: { participants: true } } },
  });
  if (!e) redirectWithErreur("/admin/evenements", "Événement introuvable.");

  await prisma.auditLog.create({
    data: {
      action: "evenement_supprime",
      entite: "Event",
      entiteId: id,
      acteur: await acteurEquipe(),
      detail: `Suppression de « ${e.titre} » et de ses ${e._count.participants} participant${e._count.participants > 1 ? "s" : ""}.`,
    },
  });
  await prisma.event.delete({ where: { id } });
  revalideTout();
  redirectWithFlash("/admin/evenements", `« ${e.titre} » supprimé`);
}
