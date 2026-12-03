import "server-only";

import { COORDONNEES } from "@/lib/coordonnees";
import { PIED_CANCHAM, RESEAUX, type Reseau } from "@/lib/lettre-blocs";
import { getProfilChambreBrut } from "@/lib/profil-chambre";
import { completerProfil, sansDefauts } from "@/lib/profil-chambre-defauts";

export type Mentions = { texte: string; confidentialite: string; copyright: string; adresse: string; email: string; telephone: string };

const valide = (e: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e);

export async function getParametres() {
  return calculer(await getProfilChambreBrut());
}

export async function parametresPourCourriel() {
  try {
    return await getParametres();
  } catch (e) {
    console.error("[parametres] fiche illisible, valeurs par défaut utilisées", e);
    return calculer(null);
  }
}

function presentation(description: string): string {
  const texte = description.replace(/\s+/g, " ").trim();
  if (!texte) return "";
  const phrase = texte.match(/^.+?[.!?](\s|$)/)?.[0].trim() ?? texte;
  return phrase.length <= 220 ? phrase : `${phrase.slice(0, 217).trimEnd()}…`;
}

export function calculer(brut: Awaited<ReturnType<typeof getProfilChambreBrut>>) {
  const p = completerProfil(brut);
  const neutre = sansDefauts(brut);

  const regles = Object.fromEntries(RESEAUX.map((r) => [r, brut?.[r]?.trim() ?? ""]).filter(([, v]) => v)) as Partial<Record<Reseau, string>>;
  const reseaux: Partial<Record<Reseau, string>> = Object.keys(regles).length || neutre
    ? regles
    : { facebook: COORDONNEES.reseaux.facebook, linkedin: COORDONNEES.reseaux.linkedin };

  const mentions: Mentions = {
    texte: neutre ? presentation(p.description) : PIED_CANCHAM,
    confidentialite: brut?.confidentialite.trim() || (neutre ? "" : COORDONNEES.legal.confidentialite),
    copyright: brut?.copyright.trim() || `© ${new Date().getFullYear()} ${p.nom}. Tous droits réservés.`,
    adresse: p.adresse,
    email: p.email,
    telephone: p.telephone,
  };

  const equipe = brut?.courrielEquipe.trim() ?? "";
  const courrielEquipe = valide(equipe)
    ? equipe
    : neutre
      ? p.email
      : process.env.COURRIEL_EQUIPE || COORDONNEES.email;

  return { reseaux, mentions, courrielEquipe };
}

export async function courrielEquipe(): Promise<string> {
  try {
    return (await getParametres()).courrielEquipe;
  } catch (e) {
    console.error("[parametres] courriel de l'équipe illisible, valeur du serveur utilisée", e);
    return process.env.COURRIEL_EQUIPE || COORDONNEES.email;
  }
}
