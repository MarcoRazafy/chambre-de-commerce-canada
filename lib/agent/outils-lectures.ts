import "server-only";

import { exigerEquipe } from "@/lib/autorisations";
import { prisma } from "@/lib/db";
import { lireDoc, sansBalise, TYPES_SECTION, type Section } from "@/lib/lettre-blocs";
import { fmtMontant } from "@/lib/membership";
import { chaine, choix, extrait, jour, n, nombre, objet, t, type Outil } from "@/lib/agent/outils-commun";

const STATUTS = ["candidature", "refusee", "en_attente", "a_jour", "en_retard"] as const;
type Statut = (typeof STATUTS)[number];
const estStatut = (v: unknown): v is Statut => (STATUTS as readonly string[]).includes(String(v));

/** Ce qu’une section de newsletter donne à lire, pour la désigner par sa position. */
export function texteSection(s: Section): string {
  switch (s.type) {
    case "bandeau":
      return [s.titre, s.sousTitre].map(sansBalise).filter(Boolean).join(" · ");
    case "titre":
      return sansBalise(s.texte);
    case "texte":
      return sansBalise(s.html);
    case "bouton":
      return `${sansBalise(s.libelle)}${s.url ? ` → ${s.url}` : ""}`;
    case "appel":
      return `${sansBalise(s.titre)} [${sansBalise(s.bouton)}]${s.url ? ` → ${s.url}` : ""}`;
    case "image":
      return s.alt || s.url;
    case "colonnes":
      return s.colonnes.map((c) => c.map(texteSection).join(" / ")).join(" | ");
    default:
      return "";
  }
}
export const libelleSection = (type: string) => TYPES_SECTION.find((x) => x.type === type)?.libelle ?? type;

const jourDe = (v: unknown) => {
  const d = new Date(`${t(v)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const LECTURES_PLUS: Outil[] = [
  {
    nom: "lister_membres",
    description: "Liste des membres selon leur statut, leur formule ou un tag (jusqu’à 200), avec le total. À utiliser avant une action sur plusieurs membres.",
    schema: objet({
      statut: choix(["tous", ...STATUTS]),
      formuleId: chaine("Identifiant de la formule d’adhésion, ou vide"),
      tag: chaine("Nom exact du tag, ou vide"),
    }),
    lire: async (e) => {
      const where = {
        ...(estStatut(e.statut) ? { statut: e.statut } : {}),
        ...(t(e.formuleId) ? { formuleId: t(e.formuleId) } : {}),
        ...(t(e.tag) ? { etiquettes: { has: t(e.tag) } } : {}),
      };
      const [total, membres] = await Promise.all([
        prisma.member.count({ where }),
        prisma.member.findMany({ where, orderBy: { nom: "asc" }, take: 200, select: { id: true, nom: true, statut: true } }),
      ]);
      return { total, membres };
    },
  },
  {
    nom: "listes_utiles",
    description: "Formules d’adhésion (identifiant, profil, montant) et tags de la Chambre.",
    schema: objet({}),
    lire: async () => {
      const [formules, tags] = await Promise.all([
        prisma.formuleAdhesion.findMany({ where: { active: true }, orderBy: { ordre: "asc" }, select: { id: true, profil: true, pays: true, montant: true, devise: true, _count: { select: { membres: true } } } }),
        prisma.tag.findMany({ orderBy: { nom: "asc" }, take: 200, select: { nom: true } }),
      ]);
      return {
        formules: formules.map((f) => ({ id: f.id, profil: f.profil, pays: f.pays, montant: fmtMontant(f.montant, f.devise), membres: f._count.membres })),
        tags: tags.map((x) => x.nom),
      };
    },
  },
  {
    nom: "lire_newsletter",
    description: "Contenu d’une newsletter : objet, statut et sections numérotées (position, type, texte).",
    schema: objet({ id: chaine("Identifiant de la newsletter") }),
    lire: async (e) => {
      const l = await prisma.lettre.findUnique({ where: { id: t(e.id) }, select: { id: true, sujet: true, statut: true, contenu: true, envoyeeLe: true, programmeeLe: true, destinataires: true } });
      if (!l) return { erreur: "Newsletter introuvable." };
      const doc = lireDoc(l.contenu);
      return {
        id: l.id,
        objet: l.sujet,
        statut: l.statut,
        envoyee_le: l.envoyeeLe ? jour(l.envoyeeLe) : null,
        programmee_le: l.programmeeLe?.toISOString() ?? null,
        destinataires: l.destinataires,
        sections: doc ? doc.sections.map((s, i) => ({ position: i + 1, type: libelleSection(s.type), texte: extrait(texteSection(s), 600) })) : [{ position: 1, type: "Texte", texte: extrait(l.contenu, 2000) }],
      };
    },
  },
  {
    nom: "lire_conversation",
    description: "Les 30 derniers messages d’une conversation de la messagerie à laquelle l’utilisateur participe.",
    schema: objet({ id: chaine("Identifiant de la conversation") }),
    lire: async (e) => {
      const moi = await exigerEquipe();
      const fil = await prisma.messageThread.findFirst({
        where: { id: t(e.id), participants: { some: { userId: moi.id } } },
        select: {
          id: true,
          nom: true,
          type: true,
          participants: { select: { user: { select: { nom: true, fonction: true, member: { select: { id: true, nom: true } } } } } },
          messages: { where: { supprimeLe: null }, orderBy: { sentAt: "desc" }, take: 30, select: { auteur: true, texte: true, sentAt: true } },
        },
      });
      if (!fil) return { erreur: "Conversation introuvable, ou vous n’y participez pas." };
      return {
        id: fil.id,
        nom: fil.nom,
        participants: fil.participants.map((p) => ({ nom: p.user.nom, fonction: p.user.fonction, entreprise: p.user.member })),
        messages: fil.messages.reverse().map((m) => ({ de: m.auteur, le: m.sentAt.toISOString().slice(0, 16), texte: extrait(m.texte, 1500) })),
      };
    },
  },
  {
    nom: "statistiques",
    description: "Chiffres sur une période : encaissements, factures émises, nouveaux membres, candidatures, inscriptions aux événements.",
    schema: objet({ debut: chaine("Premier jour, AAAA-MM-JJ"), fin: chaine("Dernier jour inclus, AAAA-MM-JJ") }),
    lire: async (e) => {
      const debut = jourDe(e.debut);
      const dernier = jourDe(e.fin);
      if (!debut || !dernier || dernier < debut) return { erreur: "Période invalide : donnez deux dates AAAA-MM-JJ." };
      const fin = new Date(dernier.getTime() + 86_400_000);
      const periode = { gte: debut, lt: fin };
      const [payees, emises, membres, candidatures, inscriptions, evenements] = await Promise.all([
        prisma.invoice.groupBy({ by: ["devise"], where: { statut: "payee", payeeLe: periode }, _sum: { montant: true }, _count: { _all: true } }),
        prisma.invoice.groupBy({ by: ["devise"], where: { date: periode }, _sum: { montant: true }, _count: { _all: true } }),
        prisma.member.count({ where: { adhesion: periode, statut: { in: ["a_jour", "en_attente", "en_retard"] } } }),
        prisma.member.count({ where: { createdAt: periode, statut: { in: ["candidature", "refusee"] } } }),
        prisma.attendee.count({ where: { createdAt: periode } }),
        prisma.event.count({ where: { date: periode } }),
      ]);
      const parDevise = (l: { devise: "MGA" | "CAD"; _sum: { montant: number | null }; _count: { _all: number } }[]) =>
        l.map((x) => ({ nombre: x._count._all, total: fmtMontant(x._sum.montant ?? 0, x.devise) }));
      return {
        periode: `${jour(debut)} au ${jour(dernier)}`,
        factures_payees: parDevise(payees),
        factures_emises: parDevise(emises),
        nouveaux_membres: membres,
        candidatures_recues: candidatures,
        inscriptions_aux_evenements: inscriptions,
        evenements_dans_la_periode: evenements,
      };
    },
  },
  {
    nom: "journal",
    description: "Journal d’activité de la Chambre : les dernières actions de l’équipe et des membres, de la plus récente à la plus ancienne.",
    schema: objet({ jours: nombre("Nombre de jours en arrière, de 1 à 90"), texte: chaine("Mot à chercher dans le détail, ou vide") }),
    lire: async (e) => {
      const jours = Math.min(90, Math.max(1, n(e.jours) || 7));
      const mot = t(e.texte);
      const lignes = await prisma.auditLog.findMany({
        where: { createdAt: { gte: new Date(Date.now() - jours * 86_400_000) }, ...(mot ? { detail: { contains: mot, mode: "insensitive" as const } } : {}) },
        orderBy: { createdAt: "desc" },
        take: 60,
        select: { action: true, acteur: true, detail: true, createdAt: true },
      });
      return lignes.map((l) => ({ le: l.createdAt.toISOString().slice(0, 16), par: l.acteur, action: l.action, detail: l.detail ? extrait(l.detail, 300) : null }));
    },
  },
];

/** Recherches ajoutées à l’outil « rechercher ». */
export const RECHERCHES_PLUS = ["candidatures", "contacts", "newsletters", "conversations", "offres"] as const;

export async function rechercherPlus(quoi: unknown, mot: string): Promise<unknown> {
  const contient = { contains: mot, mode: "insensitive" as const };
  if (quoi === "candidatures") {
    const l = await prisma.member.findMany({
      where: { statut: { in: ["candidature", "refusee"] }, ...(mot ? { nom: contient } : {}) },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, nom: true, statut: true, secteur: true, ville: true, createdAt: true },
    });
    return l.map((x) => ({ ...x, createdAt: undefined, recue_le: jour(x.createdAt) }));
  }
  if (quoi === "contacts") {
    const l = await prisma.user.findMany({
      where: { role: "membre", ...(mot ? { OR: [{ nom: contient }, { email: contient }, { member: { nom: contient } }] } : {}) },
      orderBy: { nom: "asc" },
      take: 20,
      select: { nom: true, fonction: true, email: true, tel: true, member: { select: { id: true, nom: true } } },
    });
    return l.map((x) => ({ nom: x.nom, fonction: x.fonction, email: x.email, telephone: x.tel, entreprise: x.member }));
  }
  if (quoi === "newsletters") {
    const l = await prisma.lettre.findMany({
      where: mot ? { sujet: contient } : {},
      orderBy: { updatedAt: "desc" },
      take: 15,
      select: { id: true, sujet: true, statut: true, envoyeeLe: true, programmeeLe: true, destinataires: true },
    });
    return l.map((x) => ({ id: x.id, objet: x.sujet, statut: x.statut, envoyee_le: x.envoyeeLe ? jour(x.envoyeeLe) : null, programmee_le: x.programmeeLe?.toISOString() ?? null, destinataires: x.destinataires }));
  }
  if (quoi === "conversations") {
    const moi = await exigerEquipe();
    const l = await prisma.messageThread.findMany({
      where: {
        participants: { some: { userId: moi.id } },
        ...(mot ? { OR: [{ nom: contient }, { participants: { some: { user: { OR: [{ nom: contient }, { member: { nom: contient } }] } } } }] } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: {
        id: true,
        nom: true,
        participants: { where: { userId: { not: moi.id } }, take: 4, select: { user: { select: { nom: true, member: { select: { nom: true } } } } } },
        messages: { where: { supprimeLe: null }, orderBy: { sentAt: "desc" }, take: 1, select: { auteur: true, texte: true, sentAt: true } },
      },
    });
    return l.map((x) => ({
      id: x.id,
      nom: x.nom,
      avec: x.participants.map((p) => [p.user.nom, p.user.member?.nom].filter(Boolean).join(" · ")),
      dernier_message: x.messages[0] ? { de: x.messages[0].auteur, le: x.messages[0].sentAt.toISOString().slice(0, 16), texte: extrait(x.messages[0].texte, 200) } : null,
    }));
  }
  if (quoi === "offres") {
    const l = await prisma.offer.findMany({ where: mot ? { titre: contient } : {}, orderBy: { createdAt: "desc" }, take: 15, select: { id: true, titre: true, prix: true, member: { select: { id: true, nom: true } } } });
    return l.map((x) => ({ id: x.id, titre: x.titre, prix: x.prix, proposee_par: x.member ?? "la Chambre" }));
  }
  return null;
}
