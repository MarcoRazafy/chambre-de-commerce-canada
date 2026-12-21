import "server-only";

import { blocBillets, MENTION_BILLET, SUJET_BILLET } from "@/lib/billet-modele";
import { urlPublique, type Courriel } from "@/lib/courriel";
import { prisma } from "@/lib/db";
import { avecVariables, hex, lireDoc, versHtml, versTexte } from "@/lib/lettre-blocs";
import { courrielBilletsEvenement } from "@/lib/modeles-courriels";
import { parametresPourCourriel } from "@/lib/parametres";
import { couleurPrincipaleChambre, logoPourCourriel } from "@/lib/profil-chambre";
import { prenomDe } from "@/lib/rappels";

export type DonneesBillet = Parameters<typeof courrielBilletsEvenement>[1] & { evenementId?: string };

/** Le courriel des billets : la lettre propre à l’événement si l’équipe en a écrit une, sinon le texte d’origine */
export async function courrielBillet(
  a: string,
  d: DonneesBillet,
  modele?: { sujet: string; contenu: string },
): Promise<Courriel> {
  const origine = await courrielBilletsEvenement(a, d);
  const m = modele ?? (await modeleDeLEvenement(d.evenementId));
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
    mention: MENTION_BILLET,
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

async function modeleDeLEvenement(id?: string) {
  if (!id) return undefined;
  const e = await prisma.event.findUnique({ where: { id }, select: { confirmationSujet: true, confirmationContenu: true } });
  return e ? { sujet: e.confirmationSujet, contenu: e.confirmationContenu } : undefined;
}
