"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adresseOuSite, oublierAdressesChambres } from "@/lib/adresse-chambre";
import { fermerSessionGM, ouvrirSessionGM } from "@/lib/auth-gm";
import { verifier } from "@/lib/auth";
import { domaineValide, normaliserDomaine } from "@/lib/brevo-domaines";
import { marquerPayee } from "@/lib/abonnement-stripe";
import { CHAMBRE_PRINCIPALE, oublierAdresses } from "@/lib/chambre-courante";
import { effacerChambre } from "@/lib/suppression-chambre";
import { MODES_PAIEMENT_CHAMBRE } from "@/lib/modes-paiement-chambre";
import { oublierReglages, prismaSysteme as db } from "@/lib/db";
import { lireRelances } from "@/lib/retards";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { estFonction, FONCTIONS } from "@/lib/fonctions-plateforme";
import { exigerGM } from "@/lib/gm";
import { archiveRecue, oublierImport } from "@/lib/import-envois";
import { ArchiveIllisible, importerArchive, type BilanImport } from "@/lib/import-ressources";
import { slugValide } from "@/lib/hote-chambre";
import { lienEntree } from "@/lib/visite-gm";
import { avecChambre } from "@/lib/chambre-courante";
import { envoyerCourriel, urlPublique } from "@/lib/courriel";
import { creerJeton } from "@/lib/jetons";
import { appliquerOffre } from "@/lib/demarrage";
import { identifiantLibre } from "@/lib/identifiant-chambre";
import { courrielNouvelEspace, courrielReinitialisation } from "@/lib/modeles-courriels";
import { minutes, oublier, origineAppelante, tentative } from "@/lib/limite";
import { refaireFacture } from "@/lib/factures-plateforme";
import { aujourdhuiISO } from "@/lib/format";
import { dureeDe, fmtDollars, lireDuree, montantsAvoir, numeroAvoir, resteACrediter } from "@/lib/plateforme";

const texte = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const fiche = (id: string) => `/gm/chambres/${encodeURIComponent(id)}`;

async function noter(chambreId: string, acteur: string, action: string, detail: string) {
  await db.auditLog.create({ data: { chambreId, action, entite: "Chambre", entiteId: chambreId, acteur: `${acteur} (administrateur de la plateforme)`, detail } });
}

async function chambreOuErreur(fd: FormData) {
  const id = texte(fd, "chambreId", 100);
  const c = id ? await db.chambre.findUnique({ where: { id }, select: { id: true, nom: true, slug: true, domaine: true, statut: true, offreId: true, dureeAbonnement: true } }) : null;
  if (!c) redirectWithErreur("/gm/chambres", "Chambre introuvable.");
  return c;
}

const ESSAIS_PAR_COMPTE = 6;
const ESSAIS_PAR_ORIGINE = 20;
const FENETRE = 15 * 60 * 1000;

function echecConnexion(message: string, email: string, suite: string): never {
  const q = new URLSearchParams({ erreur: message });
  if (email) q.set("email", email);
  if (suite.startsWith("/gm")) q.set("suite", suite);
  redirect(`/gm/connexion?${q}`);
}

export async function connexionGM(formData: FormData) {
  const email = texte(formData, "email").toLowerCase();
  const motDePasse = String(formData.get("motDePasse") ?? "");
  const suite = texte(formData, "suite", 300);
  if (!email || !motDePasse) echecConnexion("Indiquez votre adresse et votre mot de passe.", email, suite);

  const origine = await origineAppelante();
  const attente = Math.max(
    tentative(`gm:${origine}:${email}`, ESSAIS_PAR_COMPTE, FENETRE),
    tentative(`gm:${origine}`, ESSAIS_PAR_ORIGINE, FENETRE),
  );
  if (attente) echecConnexion(`Trop de tentatives. Réessayez dans ${minutes(attente)} minute${minutes(attente) > 1 ? "s" : ""}.`, email, suite);

  const compte = await db.compteGM.findUnique({ where: { email }, select: { id: true, motDePasse: true } });
  if (!compte || !verifier(motDePasse, compte.motDePasse)) echecConnexion("Adresse ou mot de passe incorrect.", email, suite);

  oublier(`gm:${origine}:${email}`);
  await ouvrirSessionGM(compte.id);
  redirect(suite.startsWith("/gm/") && !suite.startsWith("/gm/connexion") ? suite : "/gm");
}

export async function deconnexionGM() {
  await fermerSessionGM();
  redirect("/gm/connexion");
}

export async function changerOffreChambre(formData: FormData) {
  const gm = await exigerGM();
  const c = await chambreOuErreur(formData);
  const offre = await db.offre.findUnique({ where: { id: texte(formData, "offreId", 50) }, select: { id: true, nom: true, surMesure: true } });
  if (!offre) redirectWithErreur(fiche(c.id), "Offre inconnue.");
  const duree = lireDuree(formData.get("duree"));
  const autreOffre = offre.id !== c.offreId;
  const autreDuree = duree !== c.dureeAbonnement;
  if (!autreOffre && !autreDuree) redirectWithFlash(fiche(c.id), "Abonnement inchangé");
  const avant = autreOffre && offre.surMesure ? await db.offre.findUnique({ where: { id: c.offreId }, select: { fonctions: true } }) : null;
  await db.chambre.update({ where: { id: c.id }, data: { offreId: offre.id, dureeAbonnement: duree, ...(avant ? { fonctionsChoisies: avant.fonctions } : {}) } });
  if (autreOffre) await noter(c.id, gm.nom, "offre_changee", `Offre ${offre.nom}.`);
  if (autreDuree) await noter(c.id, gm.nom, "duree_changee", `Abonnement ${dureeDe(duree)} à partir de la prochaine facture.`);
  revalidatePath("/gm", "layout");
  redirectWithFlash(fiche(c.id), autreOffre ? `Offre ${offre.nom}` : `Abonnement ${dureeDe(duree)}`);
}

export async function suspendreChambre(formData: FormData) {
  const gm = await exigerGM();
  const c = await chambreOuErreur(formData);
  if (c.statut === "suspendue") redirectWithFlash(fiche(c.id), "Espace déjà suspendu");
  await db.chambre.update({ where: { id: c.id }, data: { statut: "suspendue", suspendueLe: new Date() } });
  await noter(c.id, gm.nom, "espace_suspendu", "Espace suspendu.");
  oublierAdresses();
  revalidatePath("/gm", "layout");
  redirectWithFlash(fiche(c.id), "Espace suspendu");
}

export async function reactiverChambre(formData: FormData) {
  const gm = await exigerGM();
  const c = await chambreOuErreur(formData);
  if (c.statut === "active") redirectWithFlash(fiche(c.id), "Espace déjà actif");
  await db.chambre.update({ where: { id: c.id }, data: { statut: "active", suspendueLe: null } });
  await noter(c.id, gm.nom, "espace_reactive", "Espace réactivé.");
  oublierAdresses();
  revalidatePath("/gm", "layout");
  redirectWithFlash(fiche(c.id), "Espace réactivé");
}

export async function supprimerChambre(formData: FormData) {
  const gm = await exigerGM();
  const c = await chambreOuErreur(formData);
  if (c.id === CHAMBRE_PRINCIPALE) redirectWithErreur(fiche(c.id), "La Chambre principale ne peut pas être supprimée.");
  if (texte(formData, "confirmation", 100).toLowerCase() !== c.slug) redirectWithErreur(fiche(c.id), `Tapez « ${c.slug} » pour confirmer la suppression.`);
  try {
    await effacerChambre(c.id);
  } catch (e) {
    console.error("[gm] suppression de la Chambre", c.id, e);
    redirectWithErreur(fiche(c.id), "La suppression n’a pas abouti : rien n’a été effacé.");
  }
  console.info(`[gm] Chambre ${c.nom} (${c.slug}, ${c.id}) supprimée par ${gm.nom}`);
  oublierAdresses();
  oublierAdressesChambres();
  revalidatePath("/gm", "layout");
  redirectWithFlash("/gm/chambres", `${c.nom} supprimée`);
}

const ADRESSE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const ACTEUR = (nom: string) => `${nom} (administrateur de la plateforme)`;

export async function creerChambreGM(formData: FormData) {
  const gm = await exigerGM();
  const nomChambre = texte(formData, "nomChambre", 120);
  const prenom = texte(formData, "prenom", 60);
  const nomFamille = texte(formData, "nom", 60);
  const email = texte(formData, "email").toLowerCase();
  const offreId = texte(formData, "offreId", 50);
  const fonctions = formData.getAll("fonctions").map(String).filter(estFonction);
  const inviter = formData.get("inviter") === "1";
  const duree = lireDuree(formData.get("duree"));
  const erreur: (message: string) => never = (message) =>
    redirectWithErreur(`/gm/chambres/nouvelle?${new URLSearchParams({ nomChambre, prenom, nom: nomFamille, email, offreId, duree: String(duree) })}`, message);

  if (!nomChambre) erreur("Indiquez le nom de la Chambre.");
  if (!prenom || !nomFamille) erreur("Indiquez le prénom et le nom du responsable.");
  if (!ADRESSE.test(email)) erreur("Indiquez une adresse e-mail valide.");
  const offre = await db.offre.findUnique({ where: { id: offreId }, select: { id: true, active: true } });
  if (!offre?.active) erreur("Choisissez une offre.");
  const nom = `${prenom} ${nomFamille}`;
  const slug = await identifiantLibre(nomChambre);

  let creee: { chambreId: string; userId: string };
  try {
    creee = await db.$transaction(async (tx) => {
      const ch = await tx.chambre.create({ data: { slug, nom: nomChambre, demarrage: "offre" }, select: { id: true } });
      await tx.profilChambre.create({ data: { chambreId: ch.id, nom: nomChambre, email } });
      const u = await tx.user.create({
        data: { chambreId: ch.id, role: "admin", niveauEquipe: "administrateur", nom, fonction: "", email },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: { chambreId: ch.id, action: "chambre_creee", entite: "Chambre", entiteId: ch.id, acteur: ACTEUR(gm.nom), detail: `Espace créé pour ${nom} (${email}).` },
      });
      return { chambreId: ch.id, userId: u.id };
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") erreur("Cet identifiant vient d’être pris : réessayez.");
    throw e;
  }
  oublierAdresses();
  await appliquerOffre(creee.chambreId, offre.id, fonctions, duree, ACTEUR(gm.nom));

  let message = `${nomChambre} créée`;
  if (inviter) {
    const envoye = await avecChambre(creee.chambreId, async () => {
      const base = await urlPublique("/auth/nouveau-mot-de-passe");
      const jeton = await creerJeton(creee.userId, "invitation");
      return envoyerCourriel(courrielNouvelEspace(email, nom, nomChambre, `${base}?jeton=${jeton}`));
    });
    if (envoye) await noter(creee.chambreId, gm.nom, "invitation_envoyee", `Invitation envoyée à ${nom} (${email}).`);
    message += envoye ? ` · invitation envoyée à ${email}` : " · l’invitation n’est pas partie : l’envoi de courriels n’est pas configuré";
  }
  revalidatePath("/gm", "layout");
  redirectWithFlash(fiche(creee.chambreId), message);
}

/** Nom, identifiant et domaine propre de la Chambre */
export async function modifierAdresseChambre(formData: FormData) {
  const gm = await exigerGM();
  const c = await chambreOuErreur(formData);
  const nom = texte(formData, "nom", 120);
  const slug = texte(formData, "slug", 63).toLowerCase();
  const saisi = texte(formData, "domaine", 300);
  const domaine = saisi ? normaliserDomaine(saisi) : "";
  const plateforme = process.env.DOMAINE_PLATEFORME?.trim().toLowerCase() || "";

  if (!nom) redirectWithErreur(fiche(c.id), "Indiquez le nom de la Chambre.");
  if (!slugValide(slug)) redirectWithErreur(fiche(c.id), `« ${slug} » ne peut pas servir d’identifiant : lettres minuscules, chiffres et tirets.`);
  if (domaine && !domaineValide(domaine)) redirectWithErreur(fiche(c.id), `« ${domaine} » n’est pas un nom de domaine valide.`);
  if (domaine && plateforme && (domaine === plateforme || domaine.endsWith(`.${plateforme}`))) {
    redirectWithErreur(fiche(c.id), `${domaine} appartient à la plateforme : il ne peut pas être le domaine d’une Chambre.`);
  }
  const prise = await db.chambre.findFirst({
    where: { id: { not: c.id }, OR: [{ slug }, ...(domaine ? [{ domaine }] : [])] },
    select: { slug: true },
  });
  if (prise) redirectWithErreur(fiche(c.id), prise.slug === slug ? `L’identifiant « ${slug} » est déjà pris.` : `${domaine} est déjà le domaine d’une autre Chambre.`);
  const renommee = nom !== c.nom;
  const deplacee = slug !== c.slug || (domaine || null) !== c.domaine;
  if (!renommee && !deplacee) redirectWithFlash(fiche(c.id), "Rien n’a changé");

  await db.$transaction([
    db.chambre.update({ where: { id: c.id }, data: { nom, slug, domaine: domaine || null } }),
    // Le nom public suit, sauf si la Chambre en a choisi un autre dans ses paramètres
    ...(renommee ? [db.profilChambre.updateMany({ where: { chambreId: c.id, nom: { in: [c.nom, ""] } }, data: { nom } })] : []),
  ]);
  if (renommee) await noter(c.id, gm.nom, "chambre_renommee", `Renommée : ${c.nom} devient ${nom}.`);
  if (deplacee) await noter(c.id, gm.nom, "adresse_changee", `Identifiant : ${slug}${domaine ? `, domaine ${domaine}` : ""}.`);
  oublierAdresses();
  oublierAdressesChambres();
  revalidatePath(renommee ? "/" : "/gm", "layout");
  redirectWithFlash(fiche(c.id), renommee && deplacee ? "Nom et adresse enregistrés" : renommee ? `Renommée : ${nom}` : "Adresse enregistrée");
}

const montant = (fd: FormData, k: string) => {
  const n = Number(texte(fd, k, 20).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};
const limite = (fd: FormData, k: string): number | null | undefined => {
  const v = texte(fd, k, 10);
  if (!v) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
};

export async function enregistrerOffre(formData: FormData) {
  await exigerGM();
  const id = texte(formData, "offreId", 50);
  const offre = await db.offre.findUnique({ where: { id }, select: { id: true, surMesure: true } });
  if (!offre) redirectWithErreur("/gm/offres", "Offre inconnue.");
  const nom = texte(formData, "nom", 60);
  const forfait = montant(formData, "forfait");
  const parUtilisateur = montant(formData, "parUtilisateur");
  const offerts = limite(formData, "utilisateursOfferts");
  const maxMembres = limite(formData, "maxMembres");
  const maxUtilisateurs = limite(formData, "maxUtilisateurs");
  if (!nom) redirectWithErreur("/gm/offres", "Indiquez le nom de l’offre.");
  if (forfait === null || parUtilisateur === null) redirectWithErreur("/gm/offres", "Les prix sont des montants positifs.");
  if (offerts === undefined || maxMembres === undefined || maxUtilisateurs === undefined) {
    redirectWithErreur("/gm/offres", "Les limites sont des nombres entiers (vide : sans limite).");
  }
  const fonctions = [...new Set(formData.getAll("fonctions").map(String).filter(estFonction))];
  const prixFonctions: Record<string, number> = {};
  if (offre.surMesure) {
    for (const f of FONCTIONS) {
      const p = texte(formData, `prix_${f.cle}`, 20) ? montant(formData, `prix_${f.cle}`) : 0;
      if (p === null) redirectWithErreur("/gm/offres", "Les prix sont des montants positifs.");
      prixFonctions[f.cle] = p;
    }
  }
  await db.offre.update({
    where: { id: offre.id },
    data: {
      nom, forfait, parUtilisateur, utilisateursOfferts: offerts ?? 0, maxMembres, maxUtilisateurs, fonctions,
      ...(offre.surMesure ? { prixFonctions } : {}),
    },
  });
  revalidatePath("/", "layout");
  redirectWithFlash("/gm/offres", `Offre ${nom} enregistrée`);
}

const ancreOffre = (id: string) => `/gm/offres#offre-${id}`;

/** Une nouvelle offre naît désactivée : elle n'est proposée qu'une fois ses prix et fonctions réglés */
export async function ajouterOffre(formData: FormData) {
  await exigerGM();
  const nom = texte(formData, "nom", 60);
  if (!nom) redirectWithErreur("/gm/offres", "Indiquez le nom de l’offre.");
  const { _max } = await db.offre.aggregate({ _max: { ordre: true } });
  const id = `offre-${randomBytes(4).toString("hex")}`;
  await db.offre.create({ data: { id, nom, active: false, ordre: (_max.ordre ?? 0) + 1 } });
  revalidatePath("/gm/offres");
  redirectWithFlash(ancreOffre(id), `Offre ${nom} ajoutée · désactivée tant que vous ne l’activez pas`);
}

export async function basculerOffre(formData: FormData) {
  await exigerGM();
  const offre = await db.offre.findUnique({ where: { id: texte(formData, "offreId", 50) }, select: { id: true, nom: true, active: true } });
  if (!offre) redirectWithErreur("/gm/offres", "Offre inconnue.");
  if (offre.active && (await db.offre.count({ where: { active: true } })) <= 1) {
    redirectWithErreur(ancreOffre(offre.id), "Gardez au moins une offre active : les nouvelles Chambres doivent pouvoir en choisir une.");
  }
  await db.offre.update({ where: { id: offre.id }, data: { active: !offre.active } });
  revalidatePath("/", "layout");
  redirectWithFlash(ancreOffre(offre.id), offre.active ? `Offre ${offre.nom} désactivée · les Chambres qui l’ont la gardent` : `Offre ${offre.nom} activée`);
}

export async function deplacerOffre(formData: FormData) {
  await exigerGM();
  const id = texte(formData, "offreId", 50);
  const pas = texte(formData, "sens", 10) === "haut" ? -1 : 1;
  const offres = await db.offre.findMany({ orderBy: [{ ordre: "asc" }, { id: "asc" }], select: { id: true } });
  const i = offres.findIndex((o) => o.id === id);
  const j = i + pas;
  if (i < 0 || j < 0 || j >= offres.length) redirect("/gm/offres");
  [offres[i], offres[j]] = [offres[j], offres[i]];
  await db.$transaction(offres.map((o, rang) => db.offre.update({ where: { id: o.id }, data: { ordre: rang } })));
  revalidatePath("/", "layout");
  redirect(ancreOffre(id));
}

export async function marquerFacturePayee(formData: FormData) {
  const gm = await exigerGM();
  const c = await chambreOuErreur(formData);
  const brut = texte(formData, "retour", 300);
  const retour = brut.startsWith("/gm") && !brut.startsWith("//") ? brut : fiche(c.id);
  const id = texte(formData, "factureId", 100);
  const f = await db.facturePlateforme.findFirst({ where: { id, chambreId: c.id }, select: { numero: true, payeeLe: true, annuleeLe: true } });
  if (!f) redirectWithErreur(retour, "Facture introuvable.");
  if (f.payeeLe) redirectWithFlash(retour, "Facture déjà payée");
  if (f.annuleeLe) redirectWithErreur(retour, `La facture ${f.numero} est annulée.`);
  const mode = texte(formData, "mode", 40);
  if (!MODES_PAIEMENT_CHAMBRE.includes(mode)) redirectWithErreur(retour, "Choisissez le mode de paiement.");
  const saisie = texte(formData, "date", 10);
  const le = /^\d{4}-\d{2}-\d{2}$/.test(saisie) ? new Date(`${saisie}T00:00:00Z`) : new Date();
  if (Number.isNaN(le.getTime()) || le.getTime() > Date.now()) redirectWithErreur(retour, "La date du paiement ne peut pas être dans le futur.");
  await marquerPayee(id, null, `${gm.nom} (administrateur de la plateforme)`, { le, mode, note: texte(formData, "note", 200) });
  revalidatePath("/gm", "layout");
  redirectWithFlash(retour, `Paiement confirmé · facture ${f.numero} réglée`);
}

const factures = (id: string) => `${fiche(id)}#factures`;

async function factureACorriger(formData: FormData, chambreId: string) {
  const f = await db.facturePlateforme.findFirst({ where: { id: texte(formData, "factureId", 100), chambreId }, include: { avoirs: true } });
  if (!f) redirectWithErreur(factures(chambreId), "Facture introuvable.");
  const motif = texte(formData, "motif", 200);
  if (!motif) redirectWithErreur(factures(chambreId), "Indiquez le motif.");
  return { f, motif };
}

async function prochainAvoir(chambreId: string, date: string) {
  const annee = date.slice(0, 4);
  const deja = await db.avoirPlateforme.count({ where: { chambreId, numero: { startsWith: `AV-${annee}-` } } });
  return numeroAvoir(annee, deja + 1);
}

/** Une facture non payée s'annule par un avoir de son montant ; une nouvelle peut la remplacer (offre et équipe d'aujourd'hui) */
export async function annulerFacture(formData: FormData) {
  const gm = await exigerGM();
  const c = await chambreOuErreur(formData);
  const { f, motif } = await factureACorriger(formData, c.id);
  if (f.payeeLe) redirectWithErreur(factures(c.id), `La facture ${f.numero} est payée : faites plutôt un avoir.`);
  if (f.annuleeLe) redirectWithFlash(factures(c.id), `Facture ${f.numero} déjà annulée`);
  const date = aujourdhuiISO();
  const numero = await prochainAvoir(c.id, date);
  const montants = resteACrediter(f, f.avoirs);
  const annulee = await db.$transaction(async (tx) => {
    const r = await tx.facturePlateforme.updateMany({ where: { id: f.id, payeeLe: null, annuleeLe: null }, data: { annuleeLe: new Date() } });
    if (!r.count) return false;
    await tx.avoirPlateforme.create({
      data: { chambreId: c.id, factureId: f.id, numero, date: new Date(`${date}T00:00:00Z`), motif, ...montants, acteur: ACTEUR(gm.nom) },
    });
    return true;
  });
  if (!annulee) redirectWithErreur(factures(c.id), `La facture ${f.numero} vient d’être payée ou annulée.`);
  await noter(c.id, gm.nom, "facture_annulee", `Facture ${f.numero} annulée par l’avoir ${numero} (${fmtDollars(montants.total)}) : ${motif}.`);

  let message = `Facture ${f.numero} annulée · avoir ${numero}`;
  if (formData.get("refaire") === "1") {
    const nouvelle = await avecChambre(c.id, () => refaireFacture(f));
    if (nouvelle) {
      await noter(c.id, gm.nom, "facture_refaite", `Facture ${nouvelle} émise à la place de ${f.numero}.`);
      message += ` · facture ${nouvelle} émise`;
    } else message += " · offre gratuite, pas de nouvelle facture";
  }
  revalidatePath("/", "layout");
  redirectWithFlash(factures(c.id), message);
}

/** Avoir sur une facture payée : tout ou partie de son montant, à rembourser ou à déduire */
export async function emettreAvoir(formData: FormData) {
  const gm = await exigerGM();
  const c = await chambreOuErreur(formData);
  const { f, motif } = await factureACorriger(formData, c.id);
  if (!f.payeeLe) redirectWithErreur(factures(c.id), `La facture ${f.numero} n’est pas payée : annulez-la plutôt.`);
  const saisi = montant(formData, "montant");
  const montants = saisi === null ? null : montantsAvoir(f, f.avoirs, saisi);
  if (!montants) {
    const reste = resteACrediter(f, f.avoirs).total;
    redirectWithErreur(factures(c.id), reste > 0 ? `Le montant va de 0,01 $ à ${fmtDollars(reste)}.` : `La facture ${f.numero} est déjà entièrement créditée.`);
  }
  const date = aujourdhuiISO();
  const numero = await prochainAvoir(c.id, date);
  await db.avoirPlateforme.create({
    data: { chambreId: c.id, factureId: f.id, numero, date: new Date(`${date}T00:00:00Z`), motif, ...montants, acteur: ACTEUR(gm.nom) },
  });
  await noter(c.id, gm.nom, "avoir_emis", `Avoir ${numero} sur la facture ${f.numero} (${fmtDollars(montants.total)}) : ${motif}.`);
  revalidatePath("/", "layout");
  redirectWithFlash(factures(c.id), `Avoir ${numero} émis · ${fmtDollars(montants.total)}`);
}

export async function enregistrerReglages(formData: FormData) {
  await exigerGM();
  const delai = Number(texte(formData, "delaiRetard", 4));
  const relances = lireRelances(texte(formData, "relances", 60));
  const action = texte(formData, "actionRetard", 20);
  const commission = Number(texte(formData, "commissionCotisations", 10).replace(",", ".") || "0");
  if (!Number.isInteger(delai) || delai < 0 || delai > 365) redirectWithErreur("/gm/parametres", "Le délai est un nombre de jours, de 0 à 365.");
  if (!relances) redirectWithErreur("/gm/parametres", "Les relances sont des jours après la facture, de 1 à 365 (ex. 1, 7, 14).");
  if (action !== "lecture" && action !== "blocage") redirectWithErreur("/gm/parametres", "Choisissez ce qui se passe après le délai.");
  if (!Number.isFinite(commission) || commission < 0 || commission > 30) redirectWithErreur("/gm/parametres", "La part de la plateforme va de 0 à 30 %.");
  const commissionCotisations = Math.round(commission * 100) / 100;
  await db.reglagesPlateforme.upsert({
    where: { id: "plateforme" },
    create: { id: "plateforme", delaiRetard: delai, relances, actionRetard: action, commissionCotisations },
    update: { delaiRetard: delai, relances, actionRetard: action, commissionCotisations },
  });
  oublierReglages();
  oublierAdresses();
  revalidatePath("/gm", "layout");
  redirectWithFlash("/gm/parametres", "Paramètres enregistrés");
}

export async function enregistrerIdentitePlateforme(formData: FormData) {
  await exigerGM();
  const retour = "/gm/parametres?onglet=plateforme";
  const courriel = texte(formData, "courriel", 200).toLowerCase();
  if (courriel && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(courriel)) redirectWithErreur(retour, "Indiquez une adresse e-mail valide.");
  const data = {
    nom: texte(formData, "nom", 120),
    raisonSociale: texte(formData, "raisonSociale", 200),
    adresse: String(formData.get("adresse") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 400),
    courriel,
    telephone: texte(formData, "telephone", 60),
    neq: texte(formData, "neq", 40),
    numeroTps: texte(formData, "numeroTps", 40),
    numeroTvq: texte(formData, "numeroTvq", 40),
    hebergeur: texte(formData, "hebergeur", 300),
  };
  await db.reglagesPlateforme.upsert({ where: { id: "plateforme" }, create: { id: "plateforme", ...data }, update: data });
  revalidatePath("/", "layout");
  redirectWithFlash(retour, "Identité de la plateforme enregistrée");
}

export async function envoyerLienConnexion(formData: FormData) {
  const gm = await exigerGM();
  const c = await chambreOuErreur(formData);
  const userId = texte(formData, "userId", 100);
  const u = await db.user.findFirst({ where: { id: userId, chambreId: c.id, role: "admin" }, select: { id: true, nom: true, email: true } });
  if (!u) redirectWithErreur(fiche(c.id), "Compte introuvable.");
  const attente = tentative(`gm-lien:${u.id}`, 3, 60 * 60 * 1000);
  if (attente) redirectWithErreur(fiche(c.id), `Un lien vient déjà d’être envoyé. Réessayez dans ${minutes(attente)} minute${minutes(attente) > 1 ? "s" : ""}.`);
  const envoye = await avecChambre(c.id, async () => {
    const base = await urlPublique("/auth/nouveau-mot-de-passe");
    const jeton = await creerJeton(u.id, "reinitialisation");
    return envoyerCourriel(courrielReinitialisation(u.email, u.nom, `${base}?jeton=${jeton}`));
  });
  if (!envoye) redirectWithErreur(fiche(c.id), "Le courriel n’est pas parti : l’envoi de courriels n’est pas configuré.");
  await noter(c.id, gm.nom, "lien_connexion_envoye", `Lien de connexion envoyé à ${u.nom} (${u.email}).`);
  redirectWithFlash(fiche(c.id), `Lien envoyé à ${u.email}`);
}

export async function entrerDansChambre(formData: FormData) {
  const gm = await exigerGM();
  const c = await chambreOuErreur(formData);
  const chambre = await db.chambre.findUnique({ where: { id: c.id }, select: { accesDevJusqua: true } });
  if (!chambre?.accesDevJusqua || chambre.accesDevJusqua <= new Date()) {
    redirectWithErreur(fiche(c.id), "Cette Chambre n’autorise pas l’accès : mode développeur désactivé.");
  }
  const compte = await db.user.findFirst({
    where: { chambreId: c.id, role: "admin", niveauEquipe: "administrateur" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!compte) redirectWithErreur(fiche(c.id), "Cette Chambre n’a pas d’admin.");
  const adresse = await adresseOuSite(c.id, "equipe");
  if (!adresse) redirectWithErreur(fiche(c.id), "Cette Chambre n’a pas encore d’adresse.");
  redirect(`${adresse}/auth/entree-gm?${new URLSearchParams({ jeton: lienEntree({ c: c.id, u: compte.id, g: gm.id, n: gm.nom }) })}`);
}

export async function importerRessources(
  chambreId: unknown,
  jeton: unknown,
): Promise<{ ok: true; bilan: BilanImport } | { ok: false; erreur: string }> {
  const gm = await exigerGM();
  if (typeof chambreId !== "string" || typeof jeton !== "string") return { ok: false, erreur: "Demande invalide." };
  const c = await db.chambre.findUnique({ where: { id: chambreId.slice(0, 100) }, select: { id: true, nom: true } });
  if (!c) return { ok: false, erreur: "Chambre introuvable." };
  const archive = await archiveRecue(gm.id, jeton);
  if (!archive) return { ok: false, erreur: "L’archive n’est pas arrivée : recommencez." };

  try {
    const bilan = await importerArchive(archive, c.id);
    const quoi = `${bilan.ressources} ressource${bilan.ressources > 1 ? "s" : ""} et ${bilan.dossiers} dossier${bilan.dossiers > 1 ? "s" : ""}`;
    await noter(c.id, gm.nom, "ressources_importees", `Ressources importées : ${quoi}.`);
    console.info(`[gm] ${quoi} importés dans ${c.nom} (${c.id}) par ${gm.nom}`);
    revalidatePath("/", "layout");
    return { ok: true, bilan };
  } catch (e) {
    if (e instanceof ArchiveIllisible) return { ok: false, erreur: e.message };
    console.error("[gm] import de ressources", c.id, e);
    return { ok: false, erreur: "L’import n’a pas abouti : rien n’a été ajouté." };
  } finally {
    await oublierImport(jeton);
  }
}
