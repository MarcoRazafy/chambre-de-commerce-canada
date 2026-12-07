"use server";

import { revalidatePath } from "next/cache";
import { LOGO_EVENEMENTS, lireTailleLogo, logoConnexion, logoMenu } from "@/lib/taille-logo";
import { redirect } from "next/navigation";
import { exigerAdministrateur } from "@/lib/autorisations";
import { lienInscriptionStripe } from "@/lib/encaissement-stripe";
import { stripeConfigure } from "@/lib/stripe";
import {
  adresseValidee,
  assurerExpediteur,
  declarerDomaine,
  domaineDe,
  domaineValide,
  estWebmail,
  normaliserDomaine,
  oublierDomaine,
  verifierDomaine,
} from "@/lib/brevo-domaines";
import { adresseServeur, courrielsActifs, envoyerCourriel, gabarit, oublierExpediteur, urlPublique } from "@/lib/courriel";
import { avecPreuve, domaineDeLaPlateforme, domaineDUneAutreChambre, oublierPreuve } from "@/lib/domaine-proprietaire";
import { BLANC, contraste, CONTRASTE_MIN, couleur, fondsHaut, fondsLaterale, lisibleSur, nuanceLisible } from "@/lib/couleurs";
import { prisma } from "@/lib/db";
import { DELAI_MAX } from "@/lib/delais";
import { RESTRICTIONS } from "@/lib/membership";
import type { RestrictionMembre } from "@/lib/types";
import { RESEAUX, urlSure } from "@/lib/lettre-blocs";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { chambreCourante, oublierAdresses } from "@/lib/chambre-courante";

const PAGE = "/admin/parametres";
const texte = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const adresseValide = (e: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e);
const PARTIE_LOCALE = /^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?$/;
const nomSaisi = (fd: FormData) => texte(fd, "expediteurNom", 100).replace(/["<>]/g, "");

async function sauverExpediteur(formData: FormData) {
  const moi = await exigerAdministrateur(PAGE);
  const actuel = await prisma.profilChambre.findFirst({ select: { nom: true, expediteurDomaine: true } });
  const domaine = actuel?.expediteurDomaine ?? "";
  const expediteurNom = nomSaisi(formData);
  let locale = texte(formData, "expediteurLocale", 254).toLowerCase();
  if (locale.includes("@")) {
    if (normaliserDomaine(locale) !== domaine) redirectWithErreur(PAGE, `L’adresse doit finir par @${domaine}.`);
    locale = locale.slice(0, locale.indexOf("@"));
  }
  if (locale && !PARTIE_LOCALE.test(locale)) redirectWithErreur(PAGE, `« ${locale} » n’est pas valide avant le @.`);
  const expediteurEmail = domaine && locale ? `${locale}@${domaine}` : "";
  await prisma.profilChambre.upsert({
    where: { chambreId: await chambreCourante() },
    create: { expediteurNom, expediteurEmail },
    update: { expediteurNom, expediteurEmail },
  });
  oublierExpediteur();
  revalidatePath(PAGE);
  return { moi, domaine, email: expediteurEmail, nom: expediteurNom || actuel?.nom || "" };
}

async function preparerExpediteur(email: string, nom: string) {
  if (email && (await adresseValidee(email))) await assurerExpediteur(email, nom);
}

export async function enregistrerExpediteur(formData: FormData) {
  if (texte(formData, "expediteurDomaine")) return ajouterDomaineExpediteur(formData);
  const { email, nom } = await sauverExpediteur(formData);
  await preparerExpediteur(email, nom);
  redirectWithFlash(PAGE, "Expéditeur enregistré");
}

export async function ajouterDomaineExpediteur(formData: FormData) {
  await sauverExpediteur(formData);
  const domaine = normaliserDomaine(texte(formData, "expediteurDomaine", 300));
  if (!domaine) redirectWithErreur(PAGE, "Indiquez votre nom de domaine.");
  if (!domaineValide(domaine)) redirectWithErreur(PAGE, `« ${domaine} » n’est pas un nom de domaine valide.`);
  if (estWebmail(domaine)) redirectWithErreur(PAGE, `${domaine} est une messagerie gratuite : indiquez le domaine de votre entreprise.`);
  if (domaineDeLaPlateforme(domaine, domaineDe(adresseServeur()))) redirectWithErreur(PAGE, `${domaine} est le domaine de la plateforme : indiquez celui de votre entreprise.`);
  const chambreId = await chambreCourante();
  if (await domaineDUneAutreChambre(chambreId, domaine)) redirectWithErreur(PAGE, `${domaine} est déjà utilisé par une autre Chambre.`);
  await prisma.profilChambre.update({ where: { chambreId }, data: { expediteurDomaine: domaine, expediteurEmail: "" } });
  oublierDomaine(domaine);
  oublierPreuve(domaine);
  oublierExpediteur();
  revalidatePath(PAGE);
  const etat = await avecPreuve(chambreId, await declarerDomaine(domaine));
  if (etat.etat === "indisponible") redirectWithErreur(PAGE, `Domaine ajouté, mais Brevo n’a pas pu être joint : ${etat.raison}.`);
  redirectWithFlash(PAGE, etat.etat === "valide" ? "Domaine ajouté et déjà validé" : "Domaine ajouté : ajoutez les enregistrements DNS ci-dessous");
}

export async function retirerDomaineExpediteur(formData: FormData) {
  await exigerAdministrateur(PAGE);
  await prisma.profilChambre.upsert({
    where: { chambreId: await chambreCourante() },
    create: { expediteurNom: nomSaisi(formData) },
    update: { expediteurNom: nomSaisi(formData), expediteurDomaine: "", expediteurEmail: "" },
  });
  oublierExpediteur();
  revalidatePath(PAGE);
  redirectWithFlash(PAGE, "Domaine retiré");
}

export async function validerDomaineExpediteur(formData: FormData) {
  const { domaine } = await sauverExpediteur(formData);
  if (!domaine) redirectWithErreur(PAGE, "Ajoutez d’abord votre nom de domaine.");
  const etat = await avecPreuve(await chambreCourante(), await declarerDomaine(domaine));
  if (etat.etat === "indisponible") redirectWithErreur(PAGE, `Brevo n’a pas pu être joint : ${etat.raison}.`);
  redirectWithFlash(PAGE, etat.etat === "valide" ? "Ce domaine est déjà validé" : "Domaine déclaré");
}

export async function verifierDomaineExpediteur(formData: FormData) {
  const { domaine, email, nom } = await sauverExpediteur(formData);
  if (!domaine) redirectWithErreur(PAGE, "Ajoutez d’abord votre nom de domaine.");
  oublierPreuve(domaine);
  const etat = await avecPreuve(await chambreCourante(), await verifierDomaine(domaine));
  oublierExpediteur();
  if (etat.etat === "valide") {
    if (email) await assurerExpediteur(email, nom);
    redirectWithFlash(PAGE, email ? `Domaine validé : les courriels partent de ${email}` : "Domaine validé : indiquez l’adresse d’expédition");
  }
  if (etat.etat === "indisponible") redirectWithErreur(PAGE, `Brevo n’a pas pu être joint : ${etat.raison}.`);
  const manquants = etat.etat === "en_attente" ? etat.enregistrements.filter((x) => !x.ok).length : 0;
  redirectWithErreur(
    PAGE,
    manquants
      ? `Pas encore validé : ${manquants} enregistrement${manquants > 1 ? "s" : ""} DNS introuvable${manquants > 1 ? "s" : ""}. Ils peuvent mettre jusqu’à 24 h à apparaître.`
      : "Pas encore validé. Réessayez dans quelques minutes.",
  );
}

export async function envoyerTestExpediteur(formData: FormData) {
  const { moi, email, nom } = await sauverExpediteur(formData);
  if (!courrielsActifs()) redirectWithErreur(PAGE, "L’envoi de courriels n’est pas configuré sur le serveur.");
  await preparerExpediteur(email, nom);
  const { html, texte: brut } = gabarit({
    titre: "Courriel de test",
    paragraphes: [
      `Bonjour ${moi.nom.split(/\s+/)[0] ?? ""},`,
      "Ce courriel vérifie l’expéditeur des courriels de la plateforme. Regardez le nom et l’adresse affichés, puis répondez pour voir où arrivent les réponses.",
    ],
  });
  const ok = await envoyerCourriel({ a: moi.email, sujet: "Test de l’expéditeur des courriels", html, texte: brut });
  if (!ok) redirectWithErreur(PAGE, "Le test n’a pas pu partir. Réessayez dans un instant.");
  redirectWithFlash(PAGE, `Test envoyé à ${moi.email}`);
}

async function enregistrerChamps(onglet: string, data: Record<string, string | number | null>, message: string): Promise<never> {
  await exigerAdministrateur(`${PAGE}?onglet=${onglet}`);
  await prisma.profilChambre.upsert({ where: { chambreId: await chambreCourante() }, create: { ...data }, update: data });
  revalidatePath("/", "layout");
  redirectWithFlash(`${PAGE}?onglet=${onglet}`, message);
}

export async function enregistrerAlertes(formData: FormData) {
  const courrielEquipe = texte(formData, "courrielEquipe").toLowerCase();
  if (courrielEquipe && !adresseValide(courrielEquipe)) redirectWithErreur(PAGE, `« ${courrielEquipe} » n’est pas une adresse e-mail valide.`);
  await enregistrerChamps("courriels", { courrielEquipe }, "Adresse des alertes enregistrée");
}

export async function enregistrerReseaux(formData: FormData) {
  const data: Record<string, string> = {};
  for (const r of RESEAUX) {
    const saisie = texte(formData, r, 500);
    const url = saisie ? urlSure(saisie) : "";
    if (saisie && !url) redirectWithErreur(`${PAGE}?onglet=reseaux`, `L’adresse ${r} n’est pas une adresse web valide.`);
    data[r] = url;
  }
  await enregistrerChamps("reseaux", data, "Réseaux sociaux enregistrés");
}

export async function connecterStripe() {
  const onglet = `${PAGE}?onglet=paiements`;
  await exigerAdministrateur(onglet);
  if (!stripeConfigure()) redirectWithErreur(onglet, "Le paiement par carte n’est pas encore disponible.");
  let lien: string;
  try {
    lien = await lienInscriptionStripe(await chambreCourante(), await urlPublique(onglet));
  } catch (e) {
    console.error("[stripe] connexion du compte de la Chambre", e);
    redirectWithErreur(onglet, "Stripe n’a pas pu ouvrir la connexion pour le moment. Réessayez plus tard ; si cela continue, écrivez au Support IT.");
  }
  redirect(lien);
}

const DEV = `${PAGE}?onglet=developpeur`;

async function superAdminDeLaChambre() {
  const moi = await exigerAdministrateur(DEV);
  if (moi.visiteGM) redirectWithErreur(DEV, "Seule la Chambre donne ou retire cette autorisation.");
  return moi;
}

export async function activerModeDeveloppeur(formData: FormData) {
  const moi = await superAdminDeLaChambre();
  const jours = Number(texte(formData, "duree", 3));
  if (![1, 7, 30].includes(jours)) redirectWithErreur(DEV, "Choisissez une durée.");
  const jusqua = new Date(Date.now() + jours * 86_400_000);
  const chambreId = await chambreCourante();
  await prisma.chambre.update({ where: { id: chambreId }, data: { accesDevJusqua: jusqua, accesDevPar: moi.nom } });
  await prisma.auditLog.create({
    data: { action: "mode_dev_active", entite: "Chambre", entiteId: chambreId, acteur: moi.nom, detail: `Accès de l’administrateur de la plateforme autorisé jusqu’au ${jusqua.toLocaleDateString("fr-FR", { timeZone: "UTC" })}.` },
  });
  oublierAdresses();
  revalidatePath(PAGE);
  redirectWithFlash(DEV, "Mode développeur activé");
}

export async function desactiverModeDeveloppeur() {
  const moi = await superAdminDeLaChambre();
  const chambreId = await chambreCourante();
  await prisma.chambre.update({ where: { id: chambreId }, data: { accesDevJusqua: null, accesDevPar: null } });
  await prisma.auditLog.create({
    data: { action: "mode_dev_desactive", entite: "Chambre", entiteId: chambreId, acteur: moi.nom, detail: "Accès de l’administrateur de la plateforme retiré." },
  });
  oublierAdresses();
  revalidatePath(PAGE);
  redirectWithFlash(DEV, "Mode développeur désactivé");
}

const CHAMPS_THEME = [
  "couleurPrincipale", "couleurLaterale", "couleurLaterale2", "couleurHaut", "couleurTexteLaterale", "couleurTexteHaut",
  "couleurConnexion", "couleurFondConnexion", "couleurTexteConnexion",
  "couleurEvenementHaut", "couleurEvenementPied", "couleurEvenementPied2",
] as const;

export async function enregistrerCouleurs(formData: FormData) {
  const data: Record<string, string> = {};
  const tailles: Record<string, number | null> = {};
  for (const [champ, bornes, ou] of [["tailleLogoConnexion", logoConnexion(false), "de connexion"], ["tailleLogoEvenements", LOGO_EVENEMENTS, "des événements"], ["tailleLogoMenu", logoMenu(true), "de la barre latérale"]] as const) {
    const t = lireTailleLogo(texte(formData, champ, 5), bornes);
    if (t === undefined) redirectWithErreur(`${PAGE}?onglet=couleurs`, `La taille du logo ${ou} va de ${bornes.min} à ${bornes.max} px.`);
    tailles[champ] = t;
  }
  for (const champ of CHAMPS_THEME) {
    const saisie = texte(formData, champ, 20);
    const valeur = couleur(saisie);
    if (saisie && !valeur) redirectWithErreur(`${PAGE}?onglet=couleurs`, "Couleur inconnue.");
    data[champ] = valeur ?? "";
  }
  if (!data.couleurLaterale) data.couleurLaterale2 = "";
  if (!data.couleurEvenementPied) data.couleurEvenementPied2 = "";
  const p = data.couleurPrincipale;
  if (p && contraste(p, BLANC) < CONTRASTE_MIN) {
    redirectWithErreur(`${PAGE}?onglet=couleurs`, `La couleur principale (${p.toUpperCase()}) est trop claire : le texte blanc des boutons ne se lit pas. Essayez ${nuanceLisible(p).toUpperCase()}.`);
  }
  const TEXTES_BARRES: [string, string, string[]][] = [
    ["couleurTexteLaterale", "Le texte du menu", fondsLaterale(data.couleurLaterale, data.couleurLaterale2)],
    ["couleurTexteHaut", "Le texte de la barre du haut", fondsHaut(data.couleurHaut)],
  ];
  for (const [champ, libelle, fonds] of TEXTES_BARRES) {
    const t = data[champ];
    if (t && !lisibleSur(fonds, t)) {
      const fond = [...fonds].sort((a, b) => contraste(a, t) - contraste(b, t))[0];
      redirectWithErreur(`${PAGE}?onglet=couleurs`, `${libelle} (${t.toUpperCase()}) ne se lit pas sur sa barre. Essayez ${nuanceLisible(t, fond).toUpperCase()}.`);
    }
  }
  if (data.couleurTexteConnexion) {
    const fond = data.couleurFondConnexion || BLANC;
    if (contraste(fond, data.couleurTexteConnexion) < CONTRASTE_MIN) {
      redirectWithErreur(`${PAGE}?onglet=couleurs`, `Le texte de la page de connexion ne se lit pas sur son fond. Essayez ${nuanceLisible(data.couleurTexteConnexion, fond).toUpperCase()}.`);
    }
  }
  await enregistrerChamps("couleurs", { ...data, ...tailles }, "Thème enregistré");
}

const ONGLET_PAIEMENTS = `${PAGE}?onglet=paiements`;

export async function connecterPaypal(formData: FormData) {
  await exigerAdministrateur(ONGLET_PAIEMENTS);
  const paypal = texte(formData, "paypal", 200).toLowerCase();
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(paypal)) redirectWithErreur(ONGLET_PAIEMENTS, "Indiquez l’adresse e-mail de votre compte PayPal.");
  await prisma.coordonneesPaiement.upsert({ where: { chambreId: await chambreCourante() }, create: { paypal }, update: { paypal } });
  revalidatePath("/", "layout");
  redirectWithFlash(ONGLET_PAIEMENTS, "PayPal connecté");
}

export async function retirerPaypal() {
  await exigerAdministrateur(ONGLET_PAIEMENTS);
  await prisma.coordonneesPaiement.updateMany({ where: { chambreId: await chambreCourante() }, data: { paypal: "" } });
  revalidatePath("/", "layout");
  redirectWithFlash(ONGLET_PAIEMENTS, "PayPal retiré");
}

export async function enregistrerDelais(formData: FormData) {
  const retour = `${PAGE}?onglet=cotisations`;
  await exigerAdministrateur(retour);
  const lire = (k: string) => Number(texte(formData, k));
  const delaiReglement = lire("delaiReglement");
  const delaiBlocage = lire("delaiBlocage");
  const saisie = texte(formData, "restrictionRetard");
  if (!RESTRICTIONS.includes(saisie as RestrictionMembre)) redirectWithErreur(retour, "Choisissez ce qui arrive après le délai de retard.");
  const restrictionRetard = saisie as RestrictionMembre;
  for (const [n, nom] of [[delaiReglement, "de règlement"], [delaiBlocage, "avant restriction"]] as const) {
    if (!Number.isInteger(n) || n < 1 || n > DELAI_MAX) redirectWithErreur(retour, `Le délai ${nom} doit être un nombre de jours entre 1 et ${DELAI_MAX}.`);
  }
  await prisma.profilChambre.upsert({
    where: { chambreId: await chambreCourante() },
    create: { delaiReglement, delaiBlocage, restrictionRetard },
    update: { delaiReglement, delaiBlocage, restrictionRetard },
  });
  revalidatePath("/", "layout");
  const apres = {
    lecture: `lecture seule après ${delaiBlocage} jours de retard`,
    blocage: `accès bloqué après ${delaiBlocage} jours de retard`,
    aucune: "aucune restriction",
  }[restrictionRetard];
  redirectWithFlash(retour, `Délais enregistrés : ${delaiReglement} jours pour régler, ${apres}`);
}
