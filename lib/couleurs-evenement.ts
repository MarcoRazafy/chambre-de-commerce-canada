import { BLANC, contraste, couleur, PRINCIPALE_DEFAUT, texteLisible, varsPrincipale, varsSecondaire } from "@/lib/couleurs";
import { tailleLogo, type BornesLogo } from "@/lib/taille-logo";

/** principale (boutons, liens), fond (couleur derrière le contenu ; vide : blanc) et filtre de l’image de fond : pas réglables par événement */
export type CouleursPage = { haut: string | null; pied: string | null; pied2: string | null; principale?: string | null; fond?: string | null; filtre?: Filtre };
/** couleur : vide, noir ; epaisseur : % de couleur posée sur l’image ; flou : % du flou le plus fort */
export type Filtre = { couleur: string | null; epaisseur: number | null; flou: number | null };

export const HAUT_DEFAUT = "#0f1d2c";
export const PIED_DEFAUT = "#a3122a";
export const PIED2_DEFAUT = "#007140";
const FOND_HAUT_DEFAUT = "linear-gradient(90deg,#14293e 0%,#0f1d2c 100%)";
const FOND_PIED_DEFAUT = "linear-gradient(100deg,#a3122a 0%,#5c1220 32%,#2a1f26 50%,#123f2d 70%,#007140 100%)";
/** Filtre de l’image de fond : par défaut noir à 55 %, un texte blanc se lit dessus même si la photo est blanche */
export const FILTRE_DEFAUT = "#000000";
export const EPAISSEUR_FILTRE: BornesLogo = { defaut: 55, min: 0, max: 100 };
export const FLOU_FOND: BornesLogo = { defaut: 0, min: 0, max: 100 };
/** Le flou le plus fort, en px, sur la page à sa taille réelle */
export const FLOU_MAX = 40;

const melange = (a: string, b: string) =>
  `#${[1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, "0")).join("")}`;

/** Les réglages de la Chambre qui habillent ses pages publiques */
export const CHAMPS_PAGES = {
  couleurHaut: true,
  couleurLaterale: true,
  couleurLaterale2: true,
  couleurPrincipale: true,
  couleurEvenementHaut: true,
  couleurEvenementPied: true,
  couleurEvenementPied2: true,
  couleurEvenementBouton: true,
  couleurEvenementFond: true,
  couleurFiltreFond: true,
  epaisseurFiltreFond: true,
  flouImageFond: true,
} as const;

/** Un champ vide suit les espaces ; une couleur d’origine choisie rend l’apparence d’origine, même si les espaces en ont une autre */
type ReglagesPages = Partial<Record<Exclude<keyof typeof CHAMPS_PAGES, "epaisseurFiltreFond" | "flouImageFond">, string | null>> & { epaisseurFiltreFond?: number | null; flouImageFond?: number | null };

export function couleursPages(r: ReglagesPages | null): CouleursPage {
  const haut = couleur(r?.couleurEvenementHaut);
  const pied = couleur(r?.couleurEvenementPied);
  const pied2 = couleur(r?.couleurEvenementPied2);
  const bouton = couleur(r?.couleurEvenementBouton);
  const fond = couleur(r?.couleurEvenementFond);
  const origine = pied === PIED_DEFAUT && pied2 === PIED2_DEFAUT;
  return {
    haut: haut ? (haut === HAUT_DEFAUT ? null : haut) : couleur(r?.couleurHaut),
    pied: pied ? (origine ? null : pied) : couleur(r?.couleurLaterale),
    pied2: pied ? (origine ? null : pied2) : couleur(r?.couleurLaterale2),
    principale: bouton ? (bouton === PRINCIPALE_DEFAUT ? null : bouton) : couleur(r?.couleurPrincipale),
    fond: fond === BLANC ? null : fond,
    filtre: { couleur: couleur(r?.couleurFiltreFond), epaisseur: r?.epaisseurFiltreFond ?? null, flou: r?.flouImageFond ?? null },
  };
}

export type StylePage = {
  fondHaut: string;
  hautSombre: boolean;
  boutonClair: boolean;
  fondPied: string;
  piedSombre: boolean;
  /** Couleur du bouton « Devenir membre » */
  bouton: string;
  /** Couleur derrière le contenu (null : blanc) ; sombre : les textes posés dessus sont blancs */
  fondPage: { couleur: string; sombre: boolean } | null;
  /** Image de fond : la couleur posée dessus, le flou en px (page à taille réelle) ; sombre : les textes posés dessus sont blancs */
  filtre: { voile: string; flou: number; sombre: boolean };
  /** Variables CSS du thème de la Chambre, posées sur toute la page (vide : couleurs par défaut) */
  vars: Record<string, string>;
};

/** Filtre clair et épais (au moins la moitié) : les textes posés sur l’image passent en foncé ; sinon, l’image domine ou le filtre est foncé, ils restent blancs */
function styleFiltre(f: Filtre | undefined): StylePage["filtre"] {
  const c = couleur(f?.couleur) ?? FILTRE_DEFAUT;
  const epaisseur = tailleLogo(f?.epaisseur, EPAISSEUR_FILTRE);
  return {
    voile: `${c}${Math.round((epaisseur / 100) * 255).toString(16).padStart(2, "0")}`,
    flou: Math.round((tailleLogo(f?.flou, FLOU_FOND) / 100) * FLOU_MAX),
    sombre: texteLisible(c) === BLANC || epaisseur < 50,
  };
}

/** Pages de connexion et d’adhésion au thème d’origine : elles ne prennent pas la couleur principale des espaces, posée sur .cadre-auth */
export const VARS_ORIGINE: Record<string, string> = Object.fromEntries([...varsPrincipale(PRINCIPALE_DEFAUT), ...varsSecondaire(PRINCIPALE_DEFAUT)].map(([nom]) => [nom, "inherit"]));

export function stylePagePublique(evenement: CouleursPage | null, chambre: CouleursPage | null): StylePage {
  const haut = couleur(evenement?.haut) ?? couleur(chambre?.haut);
  const [pied, pied2] = couleur(evenement?.pied)
    ? [couleur(evenement?.pied)!, couleur(evenement?.pied2) ?? couleur(evenement?.pied)!]
    : couleur(chambre?.pied)
      ? [couleur(chambre?.pied)!, couleur(chambre?.pied2) ?? couleur(chambre?.pied)!]
      : [null, null];
  const principale = couleur(chambre?.principale);
  const bouton = principale ?? PRINCIPALE_DEFAUT;
  const fond = couleur(chambre?.fond);
  return {
    fondHaut: haut ?? FOND_HAUT_DEFAUT,
    hautSombre: texteLisible(haut ?? HAUT_DEFAUT) === BLANC,
    boutonClair: haut ? contraste(haut, bouton) < 1.6 : false,
    bouton,
    fondPage: fond ? { couleur: fond, sombre: texteLisible(fond) === BLANC } : null,
    filtre: styleFiltre(chambre?.filtre),
    vars: principale ? Object.fromEntries([...varsPrincipale(principale), ...varsSecondaire(principale)]) : {},
    fondPied: pied && pied2 ? (pied === pied2 ? pied : `linear-gradient(100deg,${pied} 0%,${pied2} 100%)`) : FOND_PIED_DEFAUT,
    piedSombre: texteLisible(pied && pied2 ? melange(pied, pied2) : "#2a1f26") === BLANC,
  };
}
