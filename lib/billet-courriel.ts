import "server-only";

import { blocBillets, SUJET_BILLET } from "@/lib/billet-modele";
import { urlPublique, type Courriel } from "@/lib/courriel";
import { prisma } from "@/lib/db";
import { avecVariables, hex, lireDoc, versHtml, versTexte } from "@/lib/lettre-blocs";
import { courrielBilletsEvenement } from "@/lib/modeles-courriels";
import { parametresPourCourriel } from "@/lib/parametres";
import { couleurPrincipaleChambre, logoPourCourriel } from "@/lib/profil-chambre";
import { prenomDe } from "@/lib/rappels";

export type DonneesBillet = Parameters<typeof courrielBilletsEvenement>[1];

/** Le courriel des billets : la lettre de la Chambre si elle en a enregistré une, sinon le texte d’origine */
export async function courrielBillet(
  a: string,
  d: DonneesBillet,
  modele?: { sujet: string; contenu: string },
): Promise<Courriel> {
  const origine = await courrielBilletsEvenement(a, d);
  const m = modele ?? (await modeleEnregistre());
  if (!m?.contenu) return origine;
  const { reseaux, mentions } = await parametresPourCourriel();
  const doc = lireDoc(m.contenu, reseaux);
  if (!doc) return origine;
  const nom = d.participants[0]?.nom ?? "";
  const valeurs: Record<string, string> = {
    "prénom": prenomDe(nom),
    prenom: prenomDe(nom),
    nom,
    "événement": d.evenement,
    evenement: d.evenement,
    date: d.quand,
    lieu: d.lieu,
    lien: d.lien ?? "",
  };
  const principale = await couleurPrincipaleChambre();
  const o = {
    base: (await urlPublique("/")).replace(/\/$/, ""),
    vars: valeurs,
    mention: "Vous recevez ce message car vous êtes inscrit(e) à cet événement. Pour toute question, répondez à ce message.",
    desabonnement: null,
    coordonnees: { adresse: mentions.adresse, email: mentions.email, telephone: mentions.telephone, confidentialite: mentions.confidentialite },
    apres: blocBillets(d.participants, d.lien, hex("chambre", principale)),
    logo: await logoPourCourriel(),
    principale,
  };
  const codes = d.participants.map((p) => `${p.nom ? `${p.nom} — ` : ""}${p.code}`).join("\n");
  return {
    a,
    sujet: avecVariables(m.sujet || SUJET_BILLET, valeurs).slice(0, 200),
    pieces: origine.pieces,
    html: versHtml(doc, o),
    texte: [versTexte(doc, o), codes, ...(d.lien ? [d.lien] : [])].join("\n\n"),
  };
}

async function modeleEnregistre() {
  const p = await prisma.profilChambre.findFirst({ select: { billetSujet: true, billetContenu: true } });
  return p ? { sujet: p.billetSujet, contenu: p.billetContenu } : undefined;
}
