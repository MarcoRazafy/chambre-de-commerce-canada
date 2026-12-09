import "server-only";

import type Anthropic from "@anthropic-ai/sdk";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { getURLFromRedirectError } from "next/dist/client/components/redirect";
import { saveEvent } from "@/lib/actions/evenements/gestion";
import { creerFacture, marquerFacturePayee, relancerFacture } from "@/lib/actions/factures";
import { sendReminder } from "@/lib/actions/membres/paiements";
import { ouvrirConversation, sendMessage } from "@/lib/actions/messages";
import { sauverBrouillon } from "@/lib/actions/newsletter";
import { prisma } from "@/lib/db";
import { docDepuisTexte } from "@/lib/lettre-blocs";
import { fmtMontant } from "@/lib/membership";
import { getParametres } from "@/lib/parametres";

type Schema = Anthropic.Beta.BetaTool["input_schema"];
const objet = (properties: Record<string, unknown>): Schema => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const chaine = (description: string) => ({ type: "string", description });
const nombre = (description: string) => ({ type: "integer", description });
const BILLETS = {
  type: "array",
  items: objet({ nom: chaine("Ex. Standard, VIP"), prix: nombre("Dollars, 0 = gratuit"), places: nombre("0 = sans limite") }),
};

const LECTURES: Anthropic.Beta.BetaTool[] = [
  { name: "tableau_de_bord", description: "Chiffres clés de la Chambre : membres par statut, factures à encaisser et en retard, prochains événements.", input_schema: objet({}), strict: true },
  {
    name: "rechercher",
    description: "Cherche des membres, des événements ou des factures par mot (nom, titre, numéro, objet). Texte vide = les plus récents.",
    input_schema: objet({ quoi: { type: "string", enum: ["membres", "evenements", "factures"] }, texte: chaine("Mot recherché, ou vide") }),
    strict: true,
  },
  { name: "details_membre", description: "Fiche complète d'un membre : statut, formule, contacts, dernières factures.", input_schema: objet({ id: chaine("Identifiant du membre") }), strict: true },
  { name: "details_evenement", description: "Détails d'un événement : billets, places, inscrits et paiements.", input_schema: objet({ id: chaine("Identifiant de l'événement") }), strict: true },
];

const ACTIONS: Anthropic.Beta.BetaTool[] = [
  {
    name: "creer_evenement",
    description: "Crée et publie un événement. Demander confirmation.",
    input_schema: objet({
      titre: chaine("Titre"),
      date: chaine("AAAA-MM-JJ"),
      debut: chaine("HH:MM ou vide"),
      fin: chaine("HH:MM ou vide"),
      lieu: chaine("Lieu"),
      format: { type: "string", enum: ["Présentiel", "Webinaire", "Hybride"] },
      capacite: nombre("Nombre de places"),
      description: chaine("Description chaleureuse, 2 à 4 phrases"),
      public: { type: "boolean", description: "Page publique ouverte aux non-membres" },
      billetsMembres: BILLETS,
      billetsPublic: BILLETS,
    }),
    strict: true,
  },
  { name: "creer_facture", description: "Crée une facture à régler pour un membre (en $ CAD).", input_schema: objet({ membreId: chaine("Identifiant du membre"), objet: chaine("Objet"), montant: nombre("Montant en dollars") }), strict: true },
  {
    name: "enregistrer_paiement",
    description: "Marque une facture comme payée (règlement reçu par l'équipe).",
    input_schema: objet({ factureId: chaine("Identifiant de la facture"), mode: { type: "string", enum: ["Espèces", "Virement bancaire", "Mobile Money", "Chèque"] } }),
    strict: true,
  },
  { name: "relancer_facture", description: "Relance un membre pour une facture impayée (courriel + encart « Régler »).", input_schema: objet({ factureId: chaine("Identifiant de la facture") }), strict: true },
  { name: "relancer_cotisation", description: "Relance un membre en attente ou en retard pour sa cotisation.", input_schema: objet({ membreId: chaine("Identifiant du membre") }), strict: true },
  { name: "ecrire_membre", description: "Envoie un message à un membre dans la messagerie de la plateforme.", input_schema: objet({ membreId: chaine("Identifiant du membre"), message: chaine("Texte du message") }), strict: true },
  { name: "preparer_newsletter", description: "Prépare un brouillon de newsletter (non envoyé).", input_schema: objet({ sujet: chaine("Objet"), texte: chaine("Contenu, paragraphes séparés par une ligne vide") }), strict: true },
];

export const OUTILS: Anthropic.Beta.BetaTool[] = [...LECTURES, ...ACTIONS];
export const estAction = (nom: string) => ACTIONS.some((a) => a.name === nom);

type Entree = Record<string, unknown>;
const t = (v: unknown) => (typeof v === "string" ? v : "");
const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);
const jour = (d: Date) => d.toISOString().slice(0, 10);

export async function executerLecture(nom: string, e: Entree): Promise<unknown> {
  if (nom === "tableau_de_bord") {
    const limite = new Date(Date.now() - 30 * 86_400_000);
    const [statuts, aEncaisser, enRetard, prochains] = await Promise.all([
      prisma.member.groupBy({ by: ["statut"], _count: { _all: true } }),
      prisma.invoice.aggregate({ where: { statut: "envoyee" }, _count: { _all: true }, _sum: { montant: true } }),
      prisma.invoice.count({ where: { statut: "envoyee", date: { lt: limite } } }),
      prisma.event.findMany({ where: { date: { gte: new Date(jour(new Date())) } }, orderBy: { date: "asc" }, take: 5, select: { id: true, titre: true, date: true, cap: true, _count: { select: { participants: true } } } }),
    ]);
    return {
      membres: Object.fromEntries(statuts.map((s) => [s.statut, s._count._all])),
      factures_a_encaisser: { nombre: aEncaisser._count._all, total_dollars: aEncaisser._sum.montant ?? 0 },
      factures_en_retard: enRetard,
      prochains_evenements: prochains.map((p) => ({ id: p.id, titre: p.titre, date: jour(p.date), inscrits: p._count.participants, places: p.cap })),
    };
  }
  if (nom === "rechercher") {
    const mot = t(e.texte).trim();
    const contient = { contains: mot, mode: "insensitive" as const };
    if (e.quoi === "membres") {
      return prisma.member.findMany({ where: mot ? { nom: contient } : {}, orderBy: { nom: "asc" }, take: 15, select: { id: true, nom: true, statut: true, secteur: true, ville: true } });
    }
    if (e.quoi === "evenements") {
      const l = await prisma.event.findMany({ where: mot ? { titre: contient } : {}, orderBy: { date: "desc" }, take: 15, select: { id: true, titre: true, date: true, lieu: true, public: true } });
      return l.map((x) => ({ ...x, date: jour(x.date) }));
    }
    const f = await prisma.invoice.findMany({
      where: mot ? { OR: [{ numero: contient }, { objet: contient }, { member: { nom: contient } }] } : {},
      orderBy: { date: "desc" },
      take: 15,
      select: { id: true, numero: true, objet: true, montant: true, devise: true, statut: true, date: true, member: { select: { id: true, nom: true } } },
    });
    return f.map((x) => ({ id: x.id, numero: x.numero, objet: x.objet, montant: fmtMontant(x.montant, x.devise), statut: x.statut, date: jour(x.date), membre: x.member }));
  }
  if (nom === "details_membre") {
    const m = await prisma.member.findUnique({
      where: { id: t(e.id) },
      select: {
        id: true, nom: true, statut: true, secteur: true, ville: true, adhesion: true, retardDepuis: true,
        formule: { select: { profil: true, montant: true, devise: true } },
        users: { where: { role: "membre" }, select: { nom: true, email: true, fonction: true } },
        factures: { orderBy: { date: "desc" }, take: 6, select: { id: true, numero: true, objet: true, montant: true, devise: true, statut: true, date: true } },
      },
    });
    if (!m) return { erreur: "Membre introuvable." };
    return { ...m, adhesion: jour(m.adhesion), retardDepuis: m.retardDepuis ? jour(m.retardDepuis) : null, factures: m.factures.map((f) => ({ ...f, montant: fmtMontant(f.montant, f.devise), date: jour(f.date) })) };
  }
  if (nom === "details_evenement") {
    const ev = await prisma.event.findUnique({
      where: { id: t(e.id) },
      select: {
        id: true, titre: true, date: true, debut: true, fin: true, lieu: true, cap: true, public: true,
        billets: { orderBy: [{ public: "asc" }, { ordre: "asc" }], select: { nom: true, prix: true, places: true, public: true, _count: { select: { participants: true } } } },
        participants: { orderBy: { createdAt: "desc" }, take: 30, select: { nom: true, entreprise: true, statut: true, billetNom: true, montant: true } },
        _count: { select: { participants: true } },
      },
    });
    if (!ev) return { erreur: "Événement introuvable." };
    return { ...ev, date: jour(ev.date), inscrits: ev._count.participants };
  }
  return { erreur: "Outil inconnu." };
}

const dateLongue = (v: unknown) => {
  const d = new Date(`${t(v)}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? t(v) : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
};
const listeBillets = (v: unknown) =>
  (Array.isArray(v) ? (v as Entree[]) : []).map((b) => `${t(b.nom)} ${n(b.prix) ? `${n(b.prix)} $` : "gratuit"}${n(b.places) > 0 ? ` (${n(b.places)} places)` : ""}`).join(", ") || "aucun";

async function nomMembre(id: unknown): Promise<string> {
  const m = await prisma.member.findUnique({ where: { id: t(id) }, select: { nom: true } });
  return m?.nom ?? "membre introuvable";
}

async function facture(id: unknown): Promise<string> {
  const f = await prisma.invoice.findUnique({ where: { id: t(id) }, select: { numero: true, objet: true, montant: true, devise: true, member: { select: { nom: true } } } });
  return f ? `${f.numero} · ${f.member?.nom ?? "sans membre"} · ${f.objet} · ${fmtMontant(f.montant, f.devise)}` : "facture introuvable";
}

export async function resumerAction(nom: string, e: Entree): Promise<string> {
  switch (nom) {
    case "creer_evenement":
      return [
        `Créer l’événement « ${t(e.titre)} »`,
        `- ${dateLongue(e.date)}${t(e.debut) ? `, ${t(e.debut)}${t(e.fin) ? ` – ${t(e.fin)}` : ""}` : ""}`,
        `- ${t(e.lieu) || "Lieu à préciser"} · ${t(e.format)} · ${n(e.capacite)} places`,
        `- Billets des membres : ${listeBillets(e.billetsMembres)}`,
        e.public === false ? "- Réservé à la plateforme" : `- Billets du public : ${listeBillets(e.billetsPublic)}`,
      ].join("\n");
    case "creer_facture":
      return `Créer une facture pour ${await nomMembre(e.membreId)}\n- ${t(e.objet)} · ${n(e.montant)} $`;
    case "enregistrer_paiement":
      return `Marquer comme payée (${t(e.mode)})\n- ${await facture(e.factureId)}`;
    case "relancer_facture":
      return `Relancer pour cette facture (courriel et encart « Régler »)\n- ${await facture(e.factureId)}`;
    case "relancer_cotisation":
      return `Relancer ${await nomMembre(e.membreId)} pour sa cotisation`;
    case "ecrire_membre":
      return `Écrire à ${await nomMembre(e.membreId)}\n« ${t(e.message)} »`;
    case "preparer_newsletter":
      return `Préparer le brouillon de newsletter « ${t(e.sujet)} »`;
    default:
      return nom;
  }
}

export type ResultatAction = { ok: boolean; message: string; lien?: string };

async function appeler(action: (fd: FormData) => Promise<unknown>, champs: [string, string][]): Promise<ResultatAction> {
  const fd = new FormData();
  for (const [k, v] of champs) fd.append(k, v);
  try {
    await action(fd);
    return { ok: true, message: "C’est fait." };
  } catch (err) {
    if (!isRedirectError(err)) throw err;
    const brute = getURLFromRedirectError(err);
    const url = new URL(brute, "http://x");
    const message = url.searchParams.get("msg") ?? "C’est fait.";
    const ok = url.searchParams.get("ton") !== "erreur";
    url.searchParams.delete("msg");
    url.searchParams.delete("ton");
    return { ok, message, lien: ok ? `${url.pathname}${url.search}` : undefined };
  }
}

export async function executerAction(nom: string, e: Entree): Promise<ResultatAction> {
  switch (nom) {
    case "creer_evenement": {
      const billets = (cle: "billetsMembres" | "billetsPublic", liste: string) =>
        (Array.isArray(e[cle]) ? (e[cle] as Entree[]) : []).flatMap((b) => [
          [`billetId-${liste}`, ""], [`billetNom-${liste}`, t(b.nom)], [`billetPrix-${liste}`, String(n(b.prix))], [`billetPlaces-${liste}`, n(b.places) > 0 ? String(n(b.places)) : ""],
        ] as [string, string][]);
      return appeler(saveEvent, [
        ["titre", t(e.titre)], ["date", t(e.date)], ["debut", t(e.debut)], ["fin", t(e.fin)], ["lieu", t(e.lieu)],
        ["format", t(e.format) || "Présentiel"], ["cap", String(n(e.capacite) || 80)], ["desc", t(e.description)],
        ["diffusion", e.public === false ? "plateforme" : "publique"],
        ...billets("billetsMembres", "membres"),
        ...(e.public === false ? [] : billets("billetsPublic", "public")),
      ]);
    }
    case "creer_facture":
      return appeler(creerFacture, [["memberId", t(e.membreId)], ["objet", t(e.objet)], ["montant", String(n(e.montant))], ["devise", "CAD"], ["statut", "envoyee"]]);
    case "enregistrer_paiement":
      return appeler(marquerFacturePayee, [["factureId", t(e.factureId)], ["mode", t(e.mode)]]);
    case "relancer_facture":
      return appeler(relancerFacture, [["id", t(e.factureId)], ["retour", "/admin/paiements"]]);
    case "relancer_cotisation":
      return appeler(sendReminder, [["memberId", t(e.membreId)]]);
    case "ecrire_membre": {
      const fil = await appeler(ouvrirConversation, [["memberId", t(e.membreId)], ["space", "admin"]]);
      const threadId = fil.lien ? new URL(fil.lien, "http://x").searchParams.get("t") : null;
      if (!threadId) return { ok: false, message: fil.message || "Impossible d’ouvrir la conversation avec ce membre." };
      const r = await appeler(sendMessage, [["threadId", threadId], ["space", "admin"], ["texte", t(e.message)]]);
      return { ok: r.ok, message: r.ok ? "Message envoyé." : r.message, lien: `/admin/messagerie?t=${threadId}` };
    }
    case "preparer_newsletter": {
      const { reseaux, mentions } = await getParametres();
      const doc = docDepuisTexte(t(e.sujet), t(e.texte), reseaux, mentions);
      const fd = new FormData();
      fd.append("sujet", t(e.sujet));
      fd.append("contenu", JSON.stringify(doc));
      const r = await sauverBrouillon(fd);
      return "id" in r ? { ok: true, message: "Brouillon de newsletter prêt.", lien: `/admin/newsletter/${r.id}` } : { ok: false, message: r.erreur };
    }
    default:
      return { ok: false, message: "Action inconnue." };
  }
}
