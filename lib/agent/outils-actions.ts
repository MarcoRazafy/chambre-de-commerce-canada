import "server-only";

import { isRedirectError } from "next/dist/client/components/redirect-error";
import { revalidatePath } from "next/cache";
import { enregistrerOffre } from "@/lib/actions/contenu/offres";
import { saveEvent } from "@/lib/actions/evenements/gestion";
import { addAttendee } from "@/lib/actions/evenements/participants";
import { creerFacture, relancerFacture } from "@/lib/actions/factures";
import { majTagsEntreprise } from "@/lib/actions/maillage";
import { donnerAcces, rejectCandidature } from "@/lib/actions/membres/acces";
import { addContact } from "@/lib/actions/membres/contacts";
import { ajouterNoteMembre } from "@/lib/actions/membres/notes";
import { sendReminder } from "@/lib/actions/membres/paiements";
import { updateMemberProfile } from "@/lib/actions/membres/profil";
import { ouvrirConversation, sendMessage } from "@/lib/actions/messages";
import { enregistrerRappel } from "@/lib/actions/rappels";
import { exigerEquipe } from "@/lib/autorisations";
import { prisma } from "@/lib/db";
import { EVENT_FORMAT_LABEL } from "@/lib/enums";
import { lireDoc, sansBalise, type DocLettre, type Section } from "@/lib/lettre-blocs";
import { OFFRE_CANCHAM } from "@/lib/offres";
import { getParametres } from "@/lib/parametres";
import { rappelParDefaut } from "@/lib/rappels";
import { libelleSection, texteSection } from "@/lib/agent/outils-lectures";
import { appeler, chaine, choix, enLot, enumeration, extrait, ids, jour, liste, n, nombre, nomsMembres, objet, t, textes, type Entree, type Outil, type ResultatAction } from "@/lib/agent/outils-commun";

const MEMBRES = liste({ type: "string" }, "Identifiants des membres (50 au plus)");

async function cibles(v: unknown): Promise<{ id: string; nom: string }[]> {
  const noms = await nomsMembres(ids(v));
  return [...noms].map(([id, nom]) => ({ id, nom }));
}
const titreLot = async (verbe: string, v: unknown) => {
  const l = await cibles(v);
  return `${verbe} ${l.length} membre${l.length > 1 ? "s" : ""}\n${enumeration(l.map((c) => c.nom))}`;
};

/** Écrit à un membre dans la messagerie, en ouvrant la conversation s’il le faut. */
export async function ecrireAuMembre(membreId: string, message: string): Promise<ResultatAction> {
  const fil = await appeler(ouvrirConversation, [["memberId", membreId], ["space", "admin"]]);
  const threadId = fil.lien ? new URL(fil.lien, "http://x").searchParams.get("t") : null;
  if (!threadId) return { ok: false, message: fil.message || "Impossible d’ouvrir la conversation avec ce membre." };
  const r = await appeler(sendMessage, [["threadId", threadId], ["space", "admin"], ["texte", message]]);
  return { ok: r.ok, message: r.ok ? "Message envoyé." : r.message, lien: `/admin/messagerie?t=${threadId}` };
}

/* ── Événements ── */

const INTERVENANTS = liste(objet({ nom: chaine("Nom"), fonction: chaine("Fonction, ou vide"), entreprise: chaine("Entreprise, ou vide"), bio: chaine("Courte présentation, ou vide") }), "Intervenants à ajouter, ou liste vide");
const enParagraphes = (texte: string) => (/<[a-z][^>]*>/i.test(texte) ? texte : texte.split(/\n{2,}/).map((p) => `<p>${p.trim().replace(/\n/g, "<br>")}</p>`).join(""));

/** Le formulaire complet d’un événement tel qu’il est enregistré : l’action de l’éditeur remplace tout, donc tout est renvoyé. */
async function formulaireEvenement(id: string, copie = false) {
  const ev = await prisma.event.findUnique({
    where: { id },
    include: { programme: { orderBy: { ordre: "asc" } }, intervenants: { orderBy: { ordre: "asc" } }, billets: { orderBy: [{ public: "asc" }, { ordre: "asc" }] } },
  });
  if (!ev) return null;
  const champs = new Map<string, string>([
    ["titre", ev.titre], ["date", jour(ev.date)], ["debut", ev.debut ?? ""], ["fin", ev.fin ?? ""], ["lieu", ev.lieu],
    ["format", EVENT_FORMAT_LABEL[ev.format]], ["cap", String(ev.cap)], ["desc", ev.desc], ["diffusion", ev.public ? "publique" : "plateforme"], ["pourQui", ev.pourQui ?? ""],
  ]);
  const listes: [string, string][] = [
    ...ev.etiquettes.map((x): [string, string] => ["etiquettes", x]),
    ...ev.programme.flatMap((p): [string, string][] => [["etapeHeure", p.heure], ["etapeTitre", p.titre], ["etapeDetail", p.detail ?? ""]]),
    ...ev.intervenants.flatMap((i): [string, string][] => [["intervenantNom", i.nom], ["intervenantFonction", i.fonction ?? ""], ["intervenantEntreprise", i.entreprise ?? ""], ["intervenantBio", i.bio ?? ""], ["intervenantPhotoActuelle", i.photo ?? ""]]),
    ...ev.billets.flatMap((b): [string, string][] => {
      const l = b.public ? "public" : "membres";
      return [[`billetId-${l}`, copie ? "" : b.id], [`billetNom-${l}`, b.nom], [`billetPrix-${l}`, String(b.prix)], [`billetPlaces-${l}`, b.places ? String(b.places) : ""]];
    }),
    // Un événement d’avant les billets n’en a aucun : l’enregistrement en exige un par liste.
    ...(["membres", "public"] as const).flatMap((l): [string, string][] =>
      ev.billets.some((b) => b.public === (l === "public")) || (l === "public" && !ev.public)
        ? []
        : [[`billetId-${l}`, ""], [`billetNom-${l}`, "Standard"], [`billetPrix-${l}`, String(l === "public" ? ev.prixPublic : ev.prix)], [`billetPlaces-${l}`, ""]],
    ),
  ];
  return { ev, champs, listes };
}

const titreEvenement = async (id: unknown) => (await prisma.event.findUnique({ where: { id: t(id) }, select: { titre: true } }))?.titre ?? "événement introuvable";

const aplati = (v: string) => sansBalise(v).replace(/\s+/g, " ").trim();
type EvenementActuel = { titre: string; date: Date; debut: string | null; fin: string | null; lieu: string; cap: number; desc: string; intervenants: { nom: string }[] };

/** Ce qui change vraiment : l’assistant recopie souvent les valeurs qu’il vient de lire, et la présentation lui est donnée sans sa mise en forme. */
function changementsEvenement(e: Entree, ev: EvenementActuel) {
  const autre = (v: unknown, actuel: string) => (t(v) && t(v) !== actuel ? t(v) : "");
  const [nouvelle, actuelle] = [aplati(t(e.description)), aplati(ev.desc)];
  const recopiee = nouvelle === actuelle || (nouvelle.length >= 2900 && actuelle.startsWith(nouvelle));
  const connus = new Set(ev.intervenants.map((i) => i.nom.trim().toLowerCase()));
  return {
    titre: autre(e.titre, ev.titre),
    date: autre(e.date, jour(ev.date)),
    debut: autre(e.debut, ev.debut ?? ""),
    fin: autre(e.fin, ev.fin ?? ""),
    lieu: autre(e.lieu, ev.lieu),
    capacite: n(e.capacite) > 0 && n(e.capacite) !== ev.cap ? n(e.capacite) : 0,
    description: nouvelle && !recopiee ? t(e.description) : "",
    intervenants: (Array.isArray(e.intervenants) ? (e.intervenants as Entree[]) : []).filter((i) => t(i.nom) && !connus.has(t(i.nom).toLowerCase())),
  };
}

const EVENEMENTS: Outil[] = [
  {
    nom: "modifier_evenement",
    description: "Modifie un événement existant. Ne remplis que ce qui change : texte vide, 0 ou liste vide = inchangé.",
    schema: objet({
      id: chaine("Identifiant de l’événement"),
      titre: chaine("Nouveau titre, ou vide"),
      date: chaine("Nouvelle date AAAA-MM-JJ, ou vide"),
      debut: chaine("Nouvelle heure de début HH:MM, ou vide"),
      fin: chaine("Nouvelle heure de fin HH:MM, ou vide"),
      lieu: chaine("Nouveau lieu, ou vide"),
      capacite: nombre("Nouveau nombre de places, ou 0"),
      description: chaine("Nouvelle présentation complète, paragraphes séparés par une ligne vide, ou vide"),
      intervenants: INTERVENANTS,
    }),
    resumer: async (e) => {
      const ev = await prisma.event.findUnique({ where: { id: t(e.id) }, select: { titre: true, date: true, debut: true, fin: true, lieu: true, cap: true, desc: true, intervenants: { select: { nom: true } } } });
      if (!ev) return "Modifier un événement introuvable";
      const c = changementsEvenement(e, ev);
      const lignes = [
        c.titre && `Titre : ${c.titre}`,
        c.date && `Date : ${c.date}`,
        (c.debut || c.fin) && `Horaire : ${c.debut || ev.debut || "à préciser"} – ${c.fin || ev.fin || "à préciser"}`,
        c.lieu && `Lieu : ${c.lieu}`,
        c.capacite > 0 && `Places : ${c.capacite}`,
        c.description && `Présentation : ${extrait(c.description, 220)}`,
        ...c.intervenants.map((i) => `Intervenant ajouté : ${[t(i.nom), t(i.fonction), t(i.entreprise)].filter(Boolean).join(", ")}`),
      ].filter((x): x is string => Boolean(x));
      return `Modifier l’événement « ${ev.titre} »\n${lignes.map((l) => `- ${l}`).join("\n") || "- Aucun changement indiqué"}`;
    },
    executer: async (e) => {
      const f = await formulaireEvenement(t(e.id));
      if (!f) return { ok: false, message: "Événement introuvable." };
      const c = changementsEvenement(e, f.ev);
      const changer = (cle: string, v: string) => v && f.champs.set(cle, v);
      changer("titre", c.titre);
      changer("date", c.date);
      changer("debut", c.debut);
      changer("fin", c.fin);
      changer("lieu", c.lieu);
      if (c.capacite > 0) f.champs.set("cap", String(c.capacite));
      if (c.description) f.champs.set("desc", enParagraphes(c.description));
      const ajoutes = c.intervenants.flatMap((i): [string, string][] => [["intervenantNom", t(i.nom)], ["intervenantFonction", t(i.fonction)], ["intervenantEntreprise", t(i.entreprise)], ["intervenantBio", t(i.bio)], ["intervenantPhotoActuelle", ""]]);
      return appeler(saveEvent, [["eventId", f.ev.id], ...f.champs, ...f.listes, ...ajoutes]);
    },
  },
  {
    nom: "dupliquer_evenement",
    description: "Crée un nouvel événement à partir d’un événement existant : mêmes lieu, présentation, programme, intervenants et billets ; sans la photo ni les inscrits.",
    schema: objet({ id: chaine("Identifiant de l’événement à copier"), date: chaine("Date du nouvel événement, AAAA-MM-JJ"), titre: chaine("Titre du nouvel événement, ou vide pour garder le même") }),
    resumer: async (e) => `Dupliquer l’événement « ${await titreEvenement(e.id)} »\n- Nouvelle date : ${t(e.date)}${t(e.titre) ? `\n- Nouveau titre : ${t(e.titre)}` : ""}`,
    executer: async (e) => {
      const f = await formulaireEvenement(t(e.id), true);
      if (!f) return { ok: false, message: "Événement introuvable." };
      f.champs.set("date", t(e.date));
      if (t(e.titre)) f.champs.set("titre", t(e.titre));
      return appeler(saveEvent, [...f.champs, ...f.listes]);
    },
  },
  {
    nom: "inscrire_participant",
    description: "Inscrit une personne à un événement (inscription faite par l’équipe, sans paiement).",
    schema: objet({ evenementId: chaine("Identifiant de l’événement"), nom: chaine("Nom de la personne"), email: chaine("Courriel, ou vide"), entreprise: chaine("Entreprise, ou vide") }),
    resumer: async (e) => `Inscrire ${t(e.nom)} à « ${await titreEvenement(e.evenementId)} »${t(e.email) || t(e.entreprise) ? `\n- ${[t(e.entreprise), t(e.email)].filter(Boolean).join(" · ")}` : ""}`,
    executer: (e) => appeler(addAttendee, [["eventId", t(e.evenementId)], ["nom", t(e.nom)], ["email", t(e.email)], ["entreprise", t(e.entreprise)]]),
  },
  {
    nom: "programmer_rappel_evenement",
    description: "Programme un courriel aux inscrits d’un événement, avant son début. Variables possibles dans l’objet et le message : {prénom}, {entreprise}, {événement}, {date}, {lieu}.",
    schema: objet({
      evenementId: chaine("Identifiant de l’événement"),
      titre: chaine("Nom interne du rappel, ex. Rappel de la veille"),
      objet: chaine("Objet du courriel"),
      message: chaine("Texte du courriel, paragraphes séparés par une ligne vide"),
      dates: liste({ type: "string" }, "Dates d’envoi, AAAA-MM-JJTHH:MM, avant le début de l’événement"),
    }),
    resumer: async (e) => `Programmer un courriel aux inscrits de « ${await titreEvenement(e.evenementId)} »\n- Envoi : ${textes(e.dates).map((d) => d.replace("T", " à ")).join(", ") || "date à préciser"}\n- Objet : ${t(e.objet)}\n- ${extrait(t(e.message), 220)}`,
    executer: async (e) => {
      const { reseaux, mentions } = await getParametres();
      const modele = rappelParDefaut(reseaux, mentions);
      const paragraphes = t(e.message).split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
      const doc = { ...modele, sections: modele.sections.flatMap((s): unknown[] => (s.type === "texte" ? paragraphes.map((p) => ({ type: "texte", texte: p })) : [s])) };
      return appeler(enregistrerRappel, [["eventId", t(e.evenementId)], ["titre", t(e.titre)], ["sujet", t(e.objet)], ["message", JSON.stringify(doc)], ...textes(e.dates).map((d): [string, string] => ["dates", d])]);
    },
  },
];

/* ── Membres ── */

const MEMBRES_OUTILS: Outil[] = [
  {
    nom: "decider_candidature",
    description: "Accepte une demande d’adhésion (le contact reçoit son accès par courriel) ou la refuse avec un commentaire gardé au dossier.",
    schema: objet({ membreId: chaine("Identifiant de la candidature"), decision: choix(["accepter", "refuser"]), commentaire: chaine("Motif du refus ; vide si la demande est acceptée") }),
    resumer: async (e) => {
      const nom = (await nomsMembres([t(e.membreId)])).get(t(e.membreId)) ?? "candidature introuvable";
      return e.decision === "refuser" ? `Refuser la candidature de ${nom}\n- Motif : ${t(e.commentaire) || "à préciser"}` : `Accepter la candidature de ${nom}\n- Son contact reçoit son accès par courriel`;
    },
    executer: (e) =>
      e.decision === "refuser"
        ? appeler(rejectCandidature, [["memberId", t(e.membreId)], ["commentaire", t(e.commentaire)]])
        : appeler(donnerAcces, [["memberId", t(e.membreId)]]),
  },
  {
    nom: "etiqueter_membres",
    description: "Ajoute ou retire des tags sur un ou plusieurs membres.",
    schema: objet({ membreIds: MEMBRES, ajouter: liste({ type: "string" }, "Tags à ajouter, ou liste vide"), retirer: liste({ type: "string" }, "Tags à retirer, ou liste vide") }),
    resumer: async (e) =>
      `${await titreLot("Changer les tags de", e.membreIds)}${textes(e.ajouter).length ? `\n- Ajouter : ${textes(e.ajouter).join(", ")}` : ""}${textes(e.retirer).length ? `\n- Retirer : ${textes(e.retirer).join(", ")}` : ""}`,
    executer: async (e) => {
      const plus = textes(e.ajouter);
      const moins = new Set(textes(e.retirer).map((x) => x.toLowerCase()));
      if (!plus.length && !moins.size) return { ok: false, message: "Aucun tag indiqué." };
      return enLot(await cibles(e.membreIds), async (id) => {
        const m = await prisma.member.findUnique({ where: { id }, select: { etiquettes: true } });
        if (!m) return { ok: false, message: "introuvable" };
        const r = await majTagsEntreprise(id, [...m.etiquettes.filter((x) => !moins.has(x.toLowerCase())), ...plus]);
        return r.ok ? { ok: true, message: "" } : { ok: false, message: r.erreur };
      }, "/admin/membres");
    },
  },
  {
    nom: "modifier_membre",
    description: "Met à jour la fiche d’un membre. Ne remplis que ce qui change : un texte vide = inchangé.",
    schema: objet({
      id: chaine("Identifiant du membre"),
      nom: chaine("Nouveau nom de l’entreprise, ou vide"),
      ville: chaine("Nouvelle ville, ou vide"),
      siteweb: chaine("Nouveau site web, ou vide"),
      activite: chaine("Nouvelle activité en une ligne, ou vide"),
      description: chaine("Nouvelle présentation de l’entreprise, ou vide"),
      besoins: chaine("Nouveaux besoins et intérêts, ou vide"),
    }),
    resumer: async (e) => {
      const m = await prisma.member.findUnique({ where: { id: t(e.id) }, select: { nom: true, ville: true, siteweb: true, activite: true, desc: true, besoins: true } });
      if (!m) return "Modifier la fiche d’un membre introuvable";
      const lignes = ([["Nom", e.nom, m.nom], ["Ville", e.ville, m.ville], ["Site web", e.siteweb, m.siteweb], ["Activité", e.activite, m.activite], ["Présentation", e.description, m.desc], ["Besoins", e.besoins, m.besoins]] as [string, unknown, string | null][])
        .filter(([, v, actuel]) => t(v) && t(v) !== (actuel ?? "").trim())
        .map(([k, v]) => `- ${k} : ${extrait(t(v), 220)}`);
      return `Modifier la fiche de ${m.nom}\n${lignes.join("\n") || "- Aucun changement indiqué"}`;
    },
    executer: async (e) => {
      const id = t(e.id);
      const m = await prisma.member.findUnique({ where: { id }, select: { nom: true, ville: true, pays: true, motivation: true, secteur: true, activite: true, desc: true, besoins: true, siteweb: true } });
      if (!m) return { ok: false, message: "Membre introuvable." };
      const r = await appeler(updateMemberProfile, [
        ["memberId", id], ["retour", `/admin/membres/${id}`],
        ["nom", t(e.nom) || m.nom], ["ville", t(e.ville) || m.ville], ["pays", m.pays ?? ""], ["motivation", m.motivation ?? ""], ["secteur", m.secteur],
        ["activite", t(e.activite) || m.activite], ["desc", t(e.description) || m.desc], ["besoins", t(e.besoins) || (m.besoins ?? "")], ["siteweb", t(e.siteweb) || (m.siteweb ?? "")],
      ]);
      return r.ok ? { ...r, lien: `/admin/membres/${id}` } : r;
    },
  },
  {
    nom: "ajouter_contact",
    description: "Ajoute une personne contact à la fiche d’un membre.",
    schema: objet({ membreId: chaine("Identifiant du membre"), nom: chaine("Nom de la personne"), email: chaine("Courriel"), fonction: chaine("Fonction, ou vide"), telephone: chaine("Téléphone, ou vide") }),
    resumer: async (e) => `Ajouter un contact à ${(await nomsMembres([t(e.membreId)])).get(t(e.membreId)) ?? "membre introuvable"}\n- ${[t(e.nom), t(e.fonction)].filter(Boolean).join(", ")}\n- ${[t(e.email), t(e.telephone)].filter(Boolean).join(" · ")}`,
    executer: (e) => appeler(addContact, [["memberId", t(e.membreId)], ["retour", `/admin/membres/${t(e.membreId)}`], ["nom", t(e.nom)], ["email", t(e.email)], ["fonction", t(e.fonction)], ["tel", t(e.telephone)]]),
  },
  {
    nom: "noter_membre",
    description: "Ajoute un commentaire interne à la fiche d’un membre ou d’une candidature (visible de l’équipe seulement).",
    schema: objet({ membreId: chaine("Identifiant du membre"), texte: chaine("Commentaire") }),
    resumer: async (e) => `Ajouter un commentaire interne sur ${(await nomsMembres([t(e.membreId)])).get(t(e.membreId)) ?? "membre introuvable"}\n« ${extrait(t(e.texte), 300)} »`,
    executer: (e) => appeler(ajouterNoteMembre, [["memberId", t(e.membreId)], ["texte", t(e.texte)]]),
  },
];

/* ── Finances et messages, en lot ── */

const LOTS: Outil[] = [
  {
    nom: "relancer_cotisations",
    description: "Relance plusieurs membres en attente ou en retard pour leur cotisation, en une seule confirmation.",
    schema: objet({ membreIds: MEMBRES }),
    resumer: (e) => titreLot("Relancer pour leur cotisation", e.membreIds),
    executer: async (e) => enLot(await cibles(e.membreIds), (id) => appeler(sendReminder, [["memberId", id]]), "/admin/membres"),
  },
  {
    nom: "relancer_factures",
    description: "Relance pour plusieurs factures impayées (courriel et encart « Régler »), en une seule confirmation.",
    schema: objet({ factureIds: liste({ type: "string" }, "Identifiants des factures (50 au plus)") }),
    resumer: async (e) => {
      const l = await prisma.invoice.findMany({ where: { id: { in: ids(e.factureIds) } }, select: { numero: true, member: { select: { nom: true } } } });
      return `Relancer pour ${l.length} facture${l.length > 1 ? "s" : ""}\n${enumeration(l.map((f) => `${f.numero} · ${f.member?.nom ?? "sans membre"}`))}`;
    },
    executer: async (e) => {
      const l = await prisma.invoice.findMany({ where: { id: { in: ids(e.factureIds) } }, select: { id: true, numero: true } });
      return enLot(l.map((f) => ({ id: f.id, nom: f.numero })), (id) => appeler(relancerFacture, [["id", id], ["retour", "/admin/paiements"]]), "/admin/paiements");
    },
  },
  {
    nom: "creer_factures",
    description: "Crée la même facture à régler pour plusieurs membres (en $ CAD), en une seule confirmation.",
    schema: objet({ membreIds: MEMBRES, objet: chaine("Objet de la facture"), montant: nombre("Montant en dollars") }),
    resumer: async (e) => `${await titreLot("Créer une facture pour", e.membreIds)}\n- ${t(e.objet)} · ${n(e.montant)} $ chacune`,
    executer: async (e) =>
      enLot(await cibles(e.membreIds), (id) => appeler(creerFacture, [["memberId", id], ["objet", t(e.objet)], ["montant", String(n(e.montant))], ["devise", "CAD"], ["statut", "envoyee"]]), "/admin/paiements"),
  },
  {
    nom: "ecrire_membres",
    description: "Envoie le même message à plusieurs membres, chacun dans sa conversation de la messagerie.",
    schema: objet({ membreIds: MEMBRES, message: chaine("Texte du message") }),
    resumer: async (e) => `${await titreLot("Écrire à", e.membreIds)}\n« ${extrait(t(e.message), 300)} »`,
    executer: async (e) => enLot(await cibles(e.membreIds), (id) => ecrireAuMembre(id, t(e.message)), "/admin/messagerie"),
  },
  {
    nom: "repondre_conversation",
    description: "Envoie un message dans une conversation existante de la messagerie.",
    schema: objet({ conversationId: chaine("Identifiant de la conversation"), message: chaine("Texte du message") }),
    resumer: async (e) => `Répondre dans la conversation\n« ${extrait(t(e.message), 400)} »`,
    executer: async (e) => {
      const r = await appeler(sendMessage, [["threadId", t(e.conversationId)], ["space", "admin"], ["texte", t(e.message)]]);
      return { ok: r.ok, message: r.ok ? "Message envoyé." : r.message, lien: r.ok ? `/admin/messagerie?t=${t(e.conversationId)}` : undefined };
    },
  },
];

/* ── Newsletter ── */

const TYPES_COMPOSABLES = ["bandeau", "titre", "texte", "bouton", "appel", "image", "separateur"];
export const SECTION = objet({
  type: choix(TYPES_COMPOSABLES, "bandeau = grand titre d’ouverture ; appel = encadré avec un bouton"),
  texte: chaine("Titre (bandeau, titre, appel), paragraphes (texte) ou description (image) ; vide sinon"),
  sousTexte: chaine("Sous-titre du bandeau, ou vide"),
  libelle: chaine("Texte du bouton (bouton, appel), ou vide"),
  url: chaine("Adresse https du bouton ou de l’image, ou vide"),
});

/** Section décrite par l’assistant → section brute, validée ensuite par lireDoc. */
function sectionBrute(s: Entree): Record<string, unknown> | null {
  const type = t(s.type);
  if (!TYPES_COMPOSABLES.includes(type)) return null;
  if (type === "bandeau") return { type, titre: t(s.texte), sousTitre: t(s.sousTexte) };
  if (type === "titre" || type === "texte") return { type, texte: t(s.texte) };
  if (type === "bouton") return { type, libelle: t(s.libelle) || "En savoir plus", url: t(s.url) };
  if (type === "appel") return { type, titre: t(s.texte), bouton: t(s.libelle) || "En savoir plus", url: t(s.url) };
  if (type === "image") return { type, url: t(s.url), alt: t(s.texte) };
  return { type };
}

export function sectionsDepuis(v: unknown): Section[] {
  const brutes = (Array.isArray(v) ? (v as Entree[]) : []).map(sectionBrute).filter(Boolean);
  return lireDoc(JSON.stringify({ v: 3, apercu: "", fond: "brume", sections: brutes }))?.sections ?? [];
}

const decrire = (s: Section) => `${libelleSection(s.type)}${texteSection(s) ? ` : ${extrait(texteSection(s), 110)}` : ""}`;
export const decrireSections = (l: Section[]) => l.map((s) => `- ${decrire(s)}`).join("\n");

type Operation = { action: string; position: number; versPosition: number; section: Section | null };
const lireOperations = (v: unknown): Operation[] =>
  (Array.isArray(v) ? (v as Entree[]) : []).slice(0, 30).map((o) => ({ action: t(o.action), position: n(o.position), versPosition: n(o.versPosition), section: sectionsDepuis([o.section])[0] ?? null }));

/** Applique les opérations dans l’ordre ; les positions comptent à partir de 1, dans la lettre telle qu’elle est à ce moment-là. */
export function appliquerOperations(sections: Section[], operations: Operation[]): Section[] | string {
  const l = [...sections];
  for (const o of operations) {
    const i = o.position - 1;
    if (o.action === "ajouter") {
      if (!o.section) return "Une section à ajouter est vide ou d’un type inconnu.";
      l.splice(o.position < 1 ? l.length : Math.min(i, l.length), 0, o.section);
    } else if (i < 0 || i >= l.length) {
      return `Il n’y a pas de section en position ${o.position}.`;
    } else if (o.action === "remplacer") {
      if (!o.section) return "La section de remplacement est vide ou d’un type inconnu.";
      l[i] = o.section;
    } else if (o.action === "supprimer") {
      l.splice(i, 1);
    } else if (o.action === "deplacer") {
      const [s] = l.splice(i, 1);
      l.splice(Math.min(Math.max(o.versPosition - 1, 0), l.length), 0, s);
    } else return "Opération inconnue.";
  }
  return l;
}

const NEWSLETTER: Outil[] = [
  {
    nom: "modifier_newsletter",
    description: "Modifie une newsletter en brouillon : ajoute, remplace, supprime ou déplace des sections. Lis-la d’abord avec lire_newsletter pour connaître les positions. Une position d’ajout à 0 place la section à la fin.",
    schema: objet({
      id: chaine("Identifiant de la newsletter"),
      objet: chaine("Nouvel objet du courriel, ou vide"),
      operations: liste(
        objet({
          action: choix(["ajouter", "remplacer", "supprimer", "deplacer"]),
          position: nombre("Position de la section visée, à partir de 1 ; pour un ajout, la place de la nouvelle section (0 = à la fin)"),
          versPosition: nombre("Nouvelle position pour un déplacement, sinon 0"),
          section: SECTION,
        }),
        "Opérations appliquées dans l’ordre",
      ),
    }),
    resumer: async (e) => {
      const l = await prisma.lettre.findUnique({ where: { id: t(e.id) }, select: { sujet: true, contenu: true } });
      const actuelles = l ? (lireDoc(l.contenu)?.sections ?? []) : [];
      const lignes = lireOperations(e.operations).map((o) =>
        o.action === "ajouter"
          ? `Ajouter ${o.position < 1 ? "à la fin" : `en position ${o.position}`} · ${o.section ? decrire(o.section) : "section vide"}`
          : o.action === "remplacer"
            ? `Remplacer la section ${o.position} · ${o.section ? decrire(o.section) : "section vide"}`
            : o.action === "supprimer"
              ? `Supprimer la section ${o.position}${actuelles[o.position - 1] ? ` · ${decrire(actuelles[o.position - 1])}` : ""}`
              : `Déplacer la section ${o.position} en position ${o.versPosition}`,
      );
      return `Modifier la newsletter « ${l?.sujet ?? "introuvable"} »\n${[t(e.objet) && t(e.objet) !== l?.sujet && `Nouvel objet : ${t(e.objet)}`, ...lignes].filter(Boolean).map((x) => `- ${x}`).join("\n") || "- Aucun changement indiqué"}`;
    },
    executer: async (e) => {
      try {
        await exigerEquipe();
      } catch (err) {
        if (isRedirectError(err)) return { ok: false, message: "Votre session a expiré : reconnectez-vous." };
        throw err;
      }
      const id = t(e.id);
      const l = await prisma.lettre.findUnique({ where: { id }, select: { sujet: true, contenu: true, statut: true } });
      if (!l) return { ok: false, message: "Newsletter introuvable." };
      if (l.statut !== "brouillon") return { ok: false, message: "Cette newsletter n’est plus un brouillon : elle ne peut plus être modifiée." };
      const doc: DocLettre | null = lireDoc(l.contenu);
      if (!doc) return { ok: false, message: "Cette newsletter est dans un ancien format : ouvrez-la dans l’éditeur pour la convertir." };
      const sections = appliquerOperations(doc.sections, lireOperations(e.operations));
      if (typeof sections === "string") return { ok: false, message: sections };
      const { count } = await prisma.lettre.updateMany({ where: { id, statut: "brouillon" }, data: { sujet: (t(e.objet) || l.sujet).slice(0, 200), contenu: JSON.stringify({ ...doc, sections: sections.slice(0, 80) }) } });
      if (!count) return { ok: false, message: "Cette newsletter n’est plus un brouillon." };
      revalidatePath("/admin/newsletter");
      revalidatePath(`/admin/newsletter/${id}`);
      return { ok: true, message: "Newsletter mise à jour.", lien: `/admin/newsletter/${id}` };
    },
  },
];

/* ── Offres ── */

const OFFRES: Outil[] = [
  {
    nom: "creer_offre",
    description: "Publie une offre ou une promotion, proposée par un membre ou par la Chambre.",
    schema: objet({ titre: chaine("Titre de l’offre"), description: chaine("Description"), prix: chaine("Prix ou avantage, ex. -20 % ; ou vide"), lien: chaine("Lien « En profiter », ou vide"), membreId: chaine("Identifiant du membre qui propose l’offre ; vide si c’est la Chambre") }),
    resumer: async (e) => `Publier l’offre « ${t(e.titre)} »\n- Proposée par ${t(e.membreId) ? ((await nomsMembres([t(e.membreId)])).get(t(e.membreId)) ?? "membre introuvable") : "la Chambre"}${t(e.prix) ? `\n- ${t(e.prix)}` : ""}\n- ${extrait(t(e.description), 220)}`,
    executer: (e) => appeler(enregistrerOffre, [["titre", t(e.titre)], ["desc", t(e.description)], ["prix", t(e.prix)], ["lien", t(e.lien)], ["memberId", t(e.membreId) || OFFRE_CANCHAM], ["emplacement", "partout"]]),
  },
];

export const ACTIONS_PLUS: Outil[] = [...EVENEMENTS, ...MEMBRES_OUTILS, ...LOTS, ...NEWSLETTER, ...OFFRES];
