import { BLANC, contraste, couleur, PRINCIPALE_DEFAUT, texteLisible, varsPrincipale, varsSecondaire } from "@/lib/couleurs";

/** principale (boutons, liens) et fond (couleur derrière le contenu ; vide : blanc) : pas réglables par événement */
export type CouleursPage = { haut: string | null; pied: string | null; pied2: string | null; principale?: string | null; fond?: string | null };

export const HAUT_DEFAUT = "#0f1d2c";
export const PIED_DEFAUT = "#a3122a";
export const PIED2_DEFAUT = "#007140";
const FOND_HAUT_DEFAUT = "linear-gradient(90deg,#14293e 0%,#0f1d2c 100%)";
const FOND_PIED_DEFAUT = "linear-gradient(100deg,#a3122a 0%,#5c1220 32%,#2a1f26 50%,#123f2d 70%,#007140 100%)";
/** Filtre sombre de l’image de fond : un texte blanc se lit dessus même si la photo est blanche */
export const VOILE_FOND = "rgb(0 0 0 / 0.55)";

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
} as const;

/** Un champ vide suit les espaces ; une couleur d’origine choisie rend l’apparence d’origine, même si les espaces en ont une autre */
export function couleursPages(r: Partial<Record<keyof typeof CHAMPS_PAGES, string | null>> | null): CouleursPage {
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
  /** Variables CSS du thème de la Chambre, posées sur toute la page (vide : couleurs par défaut) */
  vars: Record<string, string>;
};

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
    vars: principale ? Object.fromEntries([...varsPrincipale(principale), ...varsSecondaire(principale)]) : {},
    fondPied: pied && pied2 ? (pied === pied2 ? pied : `linear-gradient(100deg,${pied} 0%,${pied2} 100%)`) : FOND_PIED_DEFAUT,
    piedSombre: texteLisible(pied && pied2 ? melange(pied, pied2) : "#2a1f26") === BLANC,
  };
}
