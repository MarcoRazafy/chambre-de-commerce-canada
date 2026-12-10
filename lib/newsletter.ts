import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { chambreCourante } from "@/lib/chambre-courante";
import { prisma } from "@/lib/db";
import { courrielsActifs, envoyerCourriel, envoyerCourrielSuivi, gabarit, urlPublique } from "@/lib/courriel";
import { COORDONNEES } from "@/lib/coordonnees";
import { couleurPrincipaleChambre, getProfilChambre, logoPourCourriel } from "@/lib/profil-chambre";
import { lireDoc, versHtml, versTexte } from "@/lib/lettre-blocs";

export type Audience = {
  statuts: ("a_jour" | "en_attente" | "en_retard")[];
  etiquettes: string[];
  exclus: string[];
  contacts: "principal" | "tous";
  abonnes: boolean;
  evenement?: string;
  /** Courriel d'un événement : à qui l'envoyer (sans réglage, les anciens courriels partent à tous sauf aux absents) */
  presences?: Presence[];
};
export type Presence = "inscrits" | "presents" | "absents";
/** Inscrits : tout le monde ; Présents et Absents : selon le pointage de la liste d'accueil */
export const PRESENCES: [Presence, string][] = [
  ["inscrits", "Inscrits"],
  ["presents", "Présents"],
  ["absents", "Absents"],
];
export const AUDIENCE_DEFAUT: Audience = { statuts: ["a_jour", "en_attente", "en_retard"], etiquettes: [], exclus: [], contacts: "tous", abonnes: false };
export const STATUTS_AUDIENCE: [Audience["statuts"][number], string][] = [
  ["a_jour", "À jour"],
  ["en_attente", "En attente de paiement"],
  ["en_retard", "En retard"],
];

export function lireAudience(v: unknown): Audience {
  const o = (v && typeof v === "object" ? v : {}) as Partial<Audience>;
  const statuts = (Array.isArray(o.statuts) ? o.statuts : []).filter((s): s is Audience["statuts"][number] => STATUTS_AUDIENCE.some(([k]) => k === s));
  return {
    statuts,
    etiquettes: Array.isArray(o.etiquettes) ? o.etiquettes.map(String).filter(Boolean) : [],
    exclus: Array.isArray(o.exclus) ? o.exclus.map(String).filter(Boolean) : [],
    contacts: o.contacts === "principal" ? "principal" : "tous",
    abonnes: o.abonnes === true,
    ...(typeof o.evenement === "string" && o.evenement ? { evenement: o.evenement.slice(0, 40) } : {}),
    ...(Array.isArray(o.presences) ? { presences: PRESENCES.map(([k]) => k).filter((k) => o.presences?.includes(k)) } : {}),
  };
}

export type Destinataire = { email: string; nom: string; abonne: boolean; motif?: string; entreprise?: string };

export async function destinataires(a: Audience): Promise<Destinataire[]> {
  const parAdresse = new Map<string, Destinataire>();
  if (a.evenement) {
    const e = await prisma.event.findUnique({ where: { id: a.evenement }, select: { titre: true } });
    if (!e) return [];
    const p = a.presences;
    if (p && !p.length) return [];
    const statut = !p ? { not: "absent" as const } : p.includes("inscrits") ? undefined : { in: p.map((x) => (x === "presents" ? ("present" as const) : ("absent" as const))) };
    const inscrits = await prisma.attendee.findMany({
      where: { eventId: a.evenement, ...(statut ? { statut } : {}) },
      orderBy: { createdAt: "asc" },
      select: { email: true, nom: true },
    });
    for (const p of inscrits) {
      const cle = p.email.trim().toLowerCase();
      if (cle && !parAdresse.has(cle)) {
        parAdresse.set(cle, { email: p.email.trim(), nom: p.nom, abonne: false, motif: `Vous recevez ce message car vous êtes inscrit(e) à « ${e.titre} ».` });
      }
    }
    return [...parAdresse.values()];
  }
  if (a.statuts.length) {
    const contacts = await prisma.user.findMany({
      where: {
        role: "membre",
        ...(a.contacts === "principal" ? { contactPrincipal: true } : {}),
        member: {
          statut: { in: a.statuts },
          ...(a.etiquettes.length ? { etiquettes: { hasSome: a.etiquettes } } : {}),
          ...(a.exclus.length ? { NOT: { etiquettes: { hasSome: a.exclus } } } : {}),
        },
      },
      select: { email: true, nom: true, member: { select: { nom: true } } },
    });
    for (const c of contacts) parAdresse.set(c.email.toLowerCase(), { email: c.email, nom: c.nom, abonne: false, entreprise: c.member?.nom });
  }
  if (a.abonnes || a.etiquettes.length) {
    const abonnes = await prisma.abonne.findMany({
      where: {
        desabonneLe: null,
        erreurLe: null,
        ...(a.etiquettes.length ? { etiquettes: { hasSome: a.etiquettes } } : {}),
        ...(a.exclus.length ? { NOT: { etiquettes: { hasSome: a.exclus } } } : {}),
      },
      select: { email: true, prenom: true },
    });
    for (const x of abonnes) if (!parAdresse.has(x.email.toLowerCase())) parAdresse.set(x.email.toLowerCase(), { email: x.email, nom: x.prenom, abonne: true });
  }
  return [...parAdresse.values()];
}

function signature(email: string, chambreId = "") {
  const charge = chambreId ? `desabonnement:${chambreId}:${email.toLowerCase()}` : `desabonnement:${email.toLowerCase()}`;
  return createHmac("sha256", process.env.AUTH_SECRET ?? "cancham").update(charge).digest("base64url").slice(0, 32);
}
export function signatureValide(email: string, s: string, chambreId = "") {
  const attendu = Buffer.from(signature(email, chambreId)), recu = Buffer.from(s);
  return attendu.length === recu.length && timingSafeEqual(attendu, recu);
}

const logoMemo = new Map<string, { jusqua: number; url: string | undefined; principale: string | null; nom: string }>();
async function marqueEntreprise() {
  const chambreId = await chambreCourante();
  let m = logoMemo.get(chambreId);
  if (!m || m.jusqua < Date.now()) logoMemo.set(chambreId, (m = { jusqua: Date.now() + 30_000, url: await logoPourCourriel(), principale: await couleurPrincipaleChambre(), nom: (await getProfilChambre()).nom }));
  return m;
}

async function courrielLettre(sujet: string, contenu: string, d: Destinataire) {
  const chambreId = await chambreCourante();
  const desabonnement = d.abonne
    ? await urlPublique(`/desabonnement?${new URLSearchParams({ e: d.email, c: chambreId, s: signature(d.email, chambreId) })}`)
    : null;
  const doc = lireDoc(contenu);
  if (doc) {
    const marque = await marqueEntreprise();
    const o = {
      base: (await urlPublique("/")).replace(/\/$/, ""),
      vars: { prenom: d.nom.split(/\s+/)[0] ?? "", nom: d.nom, email: d.email, entreprise: d.entreprise ?? "", chambre: marque.nom },
      mention: d.abonne ? "Vous recevez cette lettre car vous êtes abonné(e) à la lettre d’information." : (d.motif ?? "Vous recevez ce message en tant que membre de la Chambre."),
      desabonnement,
      coordonnees: { adresse: COORDONNEES.adresse, email: COORDONNEES.email, telephone: COORDONNEES.telephone, confidentialite: COORDONNEES.legal.confidentialite },
      logo: marque.url,
      principale: marque.principale,
    };
    return { a: d.email, sujet, html: versHtml(doc, o), texte: versTexte(doc, o) };
  }
  return {
    a: d.email,
    sujet,
    ...gabarit({
      titre: sujet,
      paragraphes: contenu.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean),
      apres: desabonnement
        ? [`Vous recevez cette lettre car vous êtes abonné(e) à la lettre d’information de la Chambre. Pour ne plus la recevoir : ${desabonnement}`]
        : [d.motif ?? "Vous recevez ce message en tant que membre de la Chambre."],
    }),
  };
}

export async function envoyerLettre(lettreId: string, sujet: string, contenu: string, liste: Destinataire[]) {
  let partis = 0;
  for (const d of liste) {
    const envoi = await prisma.envoiLettre.create({ data: { lettreId, email: d.email.toLowerCase() } });
    const id = await envoyerCourrielSuivi(await courrielLettre(sujet, contenu, d), { suivi: envoi.id });
    if (id === null) {
      await prisma.envoiLettre.delete({ where: { id: envoi.id } });
      continue;
    }
    partis++;
    if (id) await prisma.envoiLettre.update({ where: { id: envoi.id }, data: { resendId: id } });
  }
  return partis;
}

export async function envoyerLettresDues(maintenant = new Date()): Promise<number> {
  if (!courrielsActifs()) return 0;
  const dues = await prisma.lettre.findMany({
    where: { statut: "programmee", programmeeLe: { lte: maintenant } },
    select: { id: true, sujet: true, contenu: true, audience: true, auteur: true },
  });
  let lettres = 0;
  for (const l of dues) {
    const { count } = await prisma.lettre.updateMany({ where: { id: l.id, statut: "programmee" }, data: { statut: "envoi" } });
    if (!count) continue;
    const liste = await destinataires(lireAudience(l.audience));
    const partis = await envoyerLettre(l.id, l.sujet, l.contenu, liste);
    await prisma.lettre.update({
      where: { id: l.id },
      data: { statut: "envoyee", envoyeeLe: new Date(), destinataires: liste.length, envoyes: partis },
    });
    await prisma.auditLog.create({
      data: { action: "lettre_envoyee", entite: "Lettre", entiteId: l.id, acteur: l.auteur, detail: `« ${l.sujet} » (envoi programmé) · ${partis} sur ${liste.length} destinataires.` },
    });
    lettres++;
  }
  return lettres;
}

export async function envoyerTest(sujet: string, contenu: string, email: string, nom: string) {
  return envoyerCourriel(await courrielLettre(`[Test] ${sujet}`, contenu, { email, nom, abonne: false }));
}
