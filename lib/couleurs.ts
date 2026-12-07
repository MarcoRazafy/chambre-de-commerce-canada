export type CouleursChambre = {
  principale: string | null;
  laterale: string | null;
  laterale2: string | null;
  haut: string | null;
  connexion: string | null;
  fondConnexion?: string | null;
  texteConnexion?: string | null;
  texteLaterale?: string | null;
  texteHaut?: string | null;
};

const HEX = /^#[0-9a-f]{6}$/i;
export const couleur = (v?: string | null) => (v && HEX.test(v.trim()) ? v.trim().toLowerCase() : null);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const versHex = (c: number[]) => `#${c.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, "0")).join("")}`;

export function nuance(hex: string, part: number): string {
  const cible = part >= 0 ? 255 : 0;
  const t = Math.abs(part);
  return versHex(rgb(hex).map((x) => x + (cible - x) * t));
}

export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((x) => {
    const c = x / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const tropClaire = (hex: string) => luminance(hex) > 0.45;

export const BLANC = "#ffffff";
export const TEXTE_FONCE = "#16202b";
export const CONTRASTE_MIN = 4.5;

export function contraste(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

export const texteLisible = (fond: string) => (contraste(fond, BLANC) >= contraste(fond, TEXTE_FONCE) ? BLANC : TEXTE_FONCE);

export function nuanceLisible(hex: string, texte: string = BLANC): string {
  const vers = luminance(texte) > luminance(hex) ? -1 : 1;
  for (let i = 1; i <= 20; i++) {
    const c = nuance(hex, vers * i * 0.05);
    if (contraste(c, texte) >= CONTRASTE_MIN) return c;
  }
  return vers < 0 ? "#000000" : BLANC;
}

/** Fonds par défaut des barres (dégradé rouge → vert du menu, bleu nuit du haut) */
export const LATERALE_DEFAUT_FONDS = ["#a3122a", "#007140"];
export const HAUT_DEFAUT_FOND = "#0f1d2c";
export const PRINCIPALE_DEFAUT = "#ad0707";

export function fondsLaterale(laterale?: string | null, laterale2?: string | null): string[] {
  const l = couleur(laterale);
  if (!l) return LATERALE_DEFAUT_FONDS;
  const l2 = couleur(laterale2);
  return l2 ? [l, l2] : [l];
}
export const fondsHaut = (haut?: string | null): string[] => [couleur(haut) ?? HAUT_DEFAUT_FOND];

export const lisibleSur = (fonds: string[], texte: string) => fonds.every((f) => contraste(f, texte) >= CONTRASTE_MIN);

/** Texte posé sur une barre : celui choisi, sinon blanc s'il se lit, sinon la première couleur sombre du thème qui se lit */
export function texteSurBarre(fonds: string[], choisi?: string | null, sombres: (string | null | undefined)[] = []): string {
  const c = couleur(choisi);
  if (c) return c;
  if (lisibleSur(fonds, BLANC)) return BLANC;
  const candidats = [...sombres.map((s) => couleur(s)).filter((s): s is string => !!s), TEXTE_FONCE];
  const pire = (t: string) => Math.min(...fonds.map((f) => contraste(f, t)));
  return candidats.find((t) => lisibleSur(fonds, t)) ?? (pire(BLANC) >= pire(TEXTE_FONCE) ? BLANC : TEXTE_FONCE);
}

/** Texte du menu et de la barre du haut : blanc sur une barre foncée, la couleur sombre du thème sur une barre claire */
export function textesBarres(c: Pick<CouleursChambre, "principale" | "laterale" | "laterale2" | "haut" | "texteLaterale" | "texteHaut">): { laterale: string; haut: string } {
  const fonce = (x?: string | null) => {
    const k = couleur(x);
    return k && contraste(k, BLANC) >= CONTRASTE_MIN ? k : null;
  };
  const profond = nuance(couleur(c.principale) ?? PRINCIPALE_DEFAUT, -0.6);
  return {
    laterale: texteSurBarre(fondsLaterale(c.laterale, c.laterale2), c.texteLaterale, [fonce(c.haut), profond]),
    haut: texteSurBarre(fondsHaut(c.haut), c.texteHaut, [fonce(c.laterale), profond]),
  };
}

/** Panneau de gauche de la page de connexion, quand il suit les espaces : la barre latérale si elle est foncée, sinon la barre du haut ; rien (gris clair par défaut) si aucune n'est réglée */
export function panneauDesEspaces(c: Pick<CouleursChambre, "laterale" | "haut">): string | null {
  for (const x of [c.laterale, c.haut]) {
    const k = couleur(x);
    if (k && contraste(k, BLANC) >= CONTRASTE_MIN) return k;
  }
  return null;
}

/** Éclaircit, sans faire passer un texte blanc sous le contraste minimum (si la couleur le permet au départ) */
function eclaircirLisible(hex: string, part: number): string {
  for (let i = Math.round(part * 100); i > 0; i--) {
    const c = nuance(hex, i / 100);
    if (contraste(c, BLANC) >= CONTRASTE_MIN) return c;
  }
  return hex;
}

/** Dégradé des boutons principaux : le début, plus clair, garde le texte blanc lisible */
export function degradeBouton(p: string, survol = false): string {
  return survol
    ? `linear-gradient(120deg,${eclaircirLisible(p, 0.25)} 0%,${eclaircirLisible(p, 0.08)} 58%,${nuance(p, -0.12)} 100%)`
    : `linear-gradient(120deg,${eclaircirLisible(p, 0.15)} 0%,${p} 58%,${nuance(p, -0.22)} 100%)`;
}

/** Couleur principale : boutons, liens, mots en relief */
export function varsPrincipale(p: string): [string, string][] {
  return [
    ["--accent", p], ["--accent-strong", nuance(p, -0.2)], ["--accent-soft", nuance(p, 0.9)],
    ["--marque-rouge", p], ["--marque-rouge-clair", nuance(p, 0.2)],
    ["--bouton-rouge", degradeBouton(p)],
    ["--bouton-rouge-survol", degradeBouton(p, true)],
    // Liserés (menus, barre de chargement, haut des cartes) et vert des décors (traits de cartes, icônes au survol)
    ["--marque-degrade", `linear-gradient(90deg,${p},${nuance(p, -0.35)})`],
    ["--deco-vert", p],
    ["--deco-fonce", nuance(p, -0.35)],
    // Couvertures par défaut (entreprise, dossier de ressources) et voile posé sur une photo de couverture
    ["--couverture", `linear-gradient(120deg,${nuance(p, 0.12)} 0%,${p} 45%,${nuance(p, -0.5)} 100%)`],
    ["--couverture-voile", `linear-gradient(135deg,${p}6b 0%,rgb(15 29 44/0.4) 52%,${nuance(p, -0.5)}6b 100%)`],
  ];
}

/** Pages publiques et de connexion : le vert CanCham (liens, champ actif, mots en couleur) prend aussi la couleur principale */
export function varsSecondaire(p: string): [string, string][] {
  return [["--marque-vert", p]];
}

const enCss = (vars: [string, string][]) => vars.map(([k, x]) => `${k}:${x}`);

const ESPACES = "html :is(.espace-admin,.espace-membre)";

/**
 * Barres claires : le blanc des textes, icônes, traits et survols du menu (classe sur-laterale) et de la barre du haut
 * (classe sur-superieure) prend la couleur du texte ; les entrées et pastilles posées sur la couleur principale, et les boutons
 * blancs (Retour), restent blancs.
 */
function cssTexteBarres(c: CouleursChambre): string {
  const t = textesBarres(c);
  let css = "";
  if (t.laterale !== BLANC) {
    css += `${ESPACES} .sur-laterale{--color-white:${t.laterale}}`;
    if (!lisibleSur(fondsLaterale(c.laterale, c.laterale2), BLANC)) css += `${ESPACES} .barre-laterale{box-shadow:inset -1px 0 0 rgb(15 29 44/.1)}`;
  }
  if (t.haut !== BLANC) css += `${ESPACES} .sur-superieure{--color-white:${t.haut}}`;
  if (css) css += `${ESPACES} :is(.sur-laterale,.sur-superieure) :is(.bg-accent,.entree-menu-actif,.bg-white){--color-white:#fff}`;
  return css;
}

export function cssCouleurs(c: CouleursChambre): string {
  const v: string[] = [];
  const p = couleur(c.principale);
  if (p) v.push(...enCss(varsPrincipale(p)));
  const l = couleur(c.laterale);
  const l2 = couleur(c.laterale2);
  if (l) v.push(`--laterale:${l2 ? `linear-gradient(180deg,${l} 0%,${l2} 100%)` : l}`);
  const h = couleur(c.haut);
  // --superieure-uni : la même couleur, pour un contour ou un fond uni (pastille des notifications, conversation sélectionnée)
  if (h) v.push(`--superieure:${h}`, `--superieure-uni:${h}`);
  // Le vert CanCham des décors (trait au-dessus du profil, haut des cartes, trait rouge → vert des panneaux) ne va qu'avec le menu par défaut, rouge → vert
  if (!p && (l || h)) {
    const fonce = nuance(PRINCIPALE_DEFAUT, -0.35);
    v.push(`--deco-vert:${PRINCIPALE_DEFAUT}`, `--deco-fonce:${fonce}`, `--marque-degrade:linear-gradient(90deg,${PRINCIPALE_DEFAUT},${fonce})`);
  }
  const k = couleur(c.connexion) ?? panneauDesEspaces(c);
  if (k) v.push(`--connexion:${k}`);
  const f = couleur(c.fondConnexion);
  const t = couleur(c.texteConnexion) ?? (f && texteLisible(f) === BLANC ? BLANC : null);
  const barres = cssTexteBarres(c);
  if (!v.length && !f && !t && !barres) return "";
  let css = (v.length ? `html :is(.espace-admin,.espace-membre,.cadre-auth){${v.join(";")}}` : "") + barres;
  if (p) {
    css += `html .cadre-auth{${enCss(varsSecondaire(p)).join(";")}}`;
    css += `html .cadre-auth .sur-couverture :is(.saillant,.saillant-vert){color:${nuance(p, 0.5)}}`;
  }
  if (f) css += `html .cadre-auth{background:${f};--fond-connexion:${f}}`;
  if (t) {
    css += `html .cadre-auth .colonne-connexion{--text:${t};--text-muted:color-mix(in srgb,${t} 80%,transparent);--text-faint:color-mix(in srgb,${t} 65%,transparent);color:${t}}`;
    css += "html .cadre-auth .colonne-connexion :is(.bg-white,.bg-surface,.bg-surface-2,.bg-surface-3,.champ-auth,.champ-auth-cadre){--text:#16202b;--text-muted:#5b6b7a;--text-faint:#617183}";
    css += `html .cadre-auth .colonne-connexion main .surtitre{color:color-mix(in srgb,${t} 80%,transparent)}`;
  }
  if (k && texteLisible(k) === BLANC) css += "html .cadre-auth .panneau-connexion{--text:#ffffff;--text-muted:rgba(255,255,255,.82);--text-faint:rgba(255,255,255,.7)}";
  return css;
}
