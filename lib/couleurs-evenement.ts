import { BLANC, contraste, couleur, texteLisible, varsPrincipale, varsSecondaire } from "@/lib/couleurs";

/** principale : couleur principale du thème de la Chambre (boutons, liens), pas réglable par événement */
export type CouleursPage = { haut: string | null; pied: string | null; pied2: string | null; principale?: string | null };

export const HAUT_DEFAUT = "#0f1d2c";
export const PIED_DEFAUT = "#a3122a";
export const PIED2_DEFAUT = "#007140";
const FOND_HAUT_DEFAUT = "linear-gradient(90deg,#14293e 0%,#0f1d2c 100%)";
const FOND_PIED_DEFAUT = "linear-gradient(100deg,#a3122a 0%,#5c1220 32%,#2a1f26 50%,#123f2d 70%,#007140 100%)";
const ROUGE_BOUTON = "#ad0707";
/** Filtre sombre de l’image de fond : un texte blanc se lit dessus même si la photo est blanche */
export const VOILE_FOND = "rgb(0 0 0 / 0.55)";

const melange = (a: string, b: string) =>
  `#${[1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, "0")).join("")}`;

export type StylePage = {
  fondHaut: string;
  hautSombre: boolean;
  boutonClair: boolean;
  fondPied: string;
  piedSombre: boolean;
  /** Couleur du bouton « Devenir membre » */
  bouton: string;
  /** Variables CSS du thème de la Chambre, posées sur toute la page (vide : couleurs par défaut) */
  vars: Record<string, string>;
};

export function stylePagePublique(evenement: CouleursPage | null, chambre: CouleursPage | null): StylePage {
  const haut = couleur(evenement?.haut) ?? couleur(chambre?.haut);
  const [pied, pied2] = couleur(evenement?.pied)
    ? [couleur(evenement?.pied)!, couleur(evenement?.pied2) ?? couleur(evenement?.pied)!]
    : couleur(chambre?.pied)
      ? [couleur(chambre?.pied)!, couleur(chambre?.pied2) ?? couleur(chambre?.pied)!]
      : [null, null];
  const principale = couleur(chambre?.principale);
  const bouton = principale ?? ROUGE_BOUTON;
  return {
    fondHaut: haut ?? FOND_HAUT_DEFAUT,
    hautSombre: texteLisible(haut ?? HAUT_DEFAUT) === BLANC,
    boutonClair: haut ? contraste(haut, bouton) < 1.6 : false,
    bouton,
    vars: principale ? Object.fromEntries([...varsPrincipale(principale), ...varsSecondaire(principale)]) : {},
    fondPied: pied && pied2 ? (pied === pied2 ? pied : `linear-gradient(100deg,${pied} 0%,${pied2} 100%)`) : FOND_PIED_DEFAUT,
    piedSombre: texteLisible(pied && pied2 ? melange(pied, pied2) : "#2a1f26") === BLANC,
  };
}
