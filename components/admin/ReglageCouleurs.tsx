"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Bell, CalendarDays, Check, Gift, ImagePlus, Lock, RotateCcw, Save, Search, Trash2, TriangleAlert, Users } from "lucide-react";
import { JetonsEnvoyes, useEnvois } from "@/components/EnvoisSuivis";
import { SubmitButton } from "@/components/form-bits";
import { Card } from "@/components/ui";
import { enregistrerCouleurs } from "@/lib/actions/parametres";
import {
  BLANC,
  contraste,
  CONTRASTE_MIN,
  degradeBouton,
  fondsHaut,
  fondsLaterale,
  HAUT_DEFAUT_FOND,
  lisibleSur,
  nuance,
  nuanceLisible,
  PRINCIPALE_DEFAUT,
  textesBarres,
} from "@/lib/couleurs";
import { stylePagePublique, VOILE_FOND } from "@/lib/couleurs-evenement";
import { LogoRogne } from "@/components/LogoRogne";
import type { CadreLogo } from "@/lib/cadre-logo";
import { LOGO_EVENEMENTS, logoMenu, tailleLogo, type BornesLogo } from "@/lib/taille-logo";

type Champ =
  | "couleurPrincipale"
  | "couleurLaterale"
  | "couleurLaterale2"
  | "couleurHaut"
  | "couleurTexteLaterale"
  | "couleurTexteHaut"
  | "couleurEvenementHaut"
  | "couleurEvenementPied"
  | "couleurEvenementPied2";
export type ValeursCouleurs = Record<Champ, string>;

const LATERALE_DEFAUT = "linear-gradient(180deg,#a3122a 0%,#5c1220 32%,#2a1f26 50%,#123f2d 70%,#007140 100%)";
const LATERALE_DEFAUT_HAUT = "#a3122a";
const VIDES: ValeursCouleurs = {
  couleurPrincipale: "",
  couleurLaterale: "",
  couleurLaterale2: "",
  couleurHaut: "",
  couleurTexteLaterale: "",
  couleurTexteHaut: "",
  couleurEvenementHaut: "",
  couleurEvenementPied: "",
  couleurEvenementPied2: "",
};

type Theme = { nom: string; principale: string; laterale: string; laterale2: string; haut: string };
const PAR_DEFAUT: Theme = { nom: "Par défaut", principale: "", laterale: "", laterale2: "", haut: "" };
const THEMES: Theme[] = [
  { nom: "Bleu nuit", principale: "#1d4ed8", laterale: "#1e3a8a", laterale2: "#0f172a", haut: "#0f172a" },
  { nom: "Vert forêt", principale: "#047857", laterale: "#065f46", laterale2: "#022c22", haut: "#052e16" },
  { nom: "Bordeaux", principale: "#9f1239", laterale: "#881337", laterale2: "#4c0519", haut: "#1c0a10" },
  { nom: "Orange brûlé", principale: "#c2410c", laterale: "#9a3412", laterale2: "#431407", haut: "#1c1917" },
  { nom: "Violet", principale: "#6d28d9", laterale: "#5b21b6", laterale2: "#2e1065", haut: "#1e1b4b" },
  { nom: "Ardoise", principale: "#0f766e", laterale: "#334155", laterale2: "#0f172a", haut: "#0f172a" },
];

type Espaces = Pick<ValeursCouleurs, "couleurPrincipale" | "couleurLaterale" | "couleurLaterale2" | "couleurHaut">;
type Evenements = Pick<ValeursCouleurs, "couleurEvenementHaut" | "couleurEvenementPied" | "couleurEvenementPied2">;
type Modele = { nom: string; espaces: Espaces; evenements: Evenements };

const PIED2_DEFAUT = "#007140";

const espacesDe = (t: Theme): Espaces => ({ couleurPrincipale: t.principale, couleurLaterale: t.laterale, couleurLaterale2: t.laterale2, couleurHaut: t.haut });

/** Un modèle, décliné pour les pages publiques (barre du haut, pied de page) */
function modele(t: Theme): Modele {
  return {
    nom: t.nom,
    espaces: espacesDe(t),
    evenements: {
      couleurEvenementHaut: t.haut || HAUT_DEFAUT_FOND,
      couleurEvenementPied: t.laterale || LATERALE_DEFAUT_HAUT,
      couleurEvenementPied2: t.laterale ? t.laterale2 : PIED2_DEFAUT,
    },
  };
}

/** Couleurs des pages publiques telles qu’elles s’affichent : un champ vide suit les espaces */
const pagesPubliques = (v: ValeursCouleurs): Evenements => ({
  couleurEvenementHaut: v.couleurEvenementHaut || v.couleurHaut || HAUT_DEFAUT_FOND,
  couleurEvenementPied: v.couleurEvenementPied || v.couleurLaterale || LATERALE_DEFAUT_HAUT,
  couleurEvenementPied2: v.couleurEvenementPied ? v.couleurEvenementPied2 : v.couleurLaterale ? v.couleurLaterale2 : PIED2_DEFAUT,
});

/** Clair : seuls le menu (ou la barre du haut des pages publiques) sont clairs ; le reste suit le logo */
function modeleClair(base: Theme): Modele {
  return {
    nom: "Clair",
    espaces: espacesDe({ ...base, laterale: BLANC, laterale2: "" }),
    evenements: {
      couleurEvenementHaut: BLANC,
      couleurEvenementPied: base.laterale || LATERALE_DEFAUT_HAUT,
      couleurEvenementPied2: base.laterale ? base.laterale2 : PIED2_DEFAUT,
    },
  };
}

const HEX = /^#?([0-9a-f]{6})$/i;
const idCouleur = (nom: Champ) => `couleur-${nom}`;
const ouvrir = (nom: Champ) => document.getElementById(idCouleur(nom))?.click();
const voile = (c: string, part: number) => `color-mix(in srgb, ${c} ${part}%, transparent)`;
const degrade = (a: string, b: string, angle = 180) => (a === b ? a : `linear-gradient(${angle}deg,${a} 0%,${b} 100%)`);

function themeDuLogo(base: string): Theme {
  const principale = contraste(base, BLANC) >= CONTRASTE_MIN ? base : nuanceLisible(base);
  const laterale = nuanceLisible(nuance(principale, -0.2));
  return { nom: "Votre logo", principale, laterale, laterale2: nuance(principale, -0.65), haut: nuance(principale, -0.78) };
}

function couleurDominante(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const cote = 64;
        const toile = document.createElement("canvas");
        toile.width = cote;
        toile.height = cote;
        const ctx = toile.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, cote, cote);
        const { data } = ctx.getImageData(0, 0, cote, cote);
        const comptes = new Map<string, { n: number; r: number; g: number; b: number }>();
        for (let i = 0; i < data.length; i += 4) {
          const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
          if (a < 200) continue;
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          if (max - min < 40 || max < 40 || min > 225) continue;
          const cle = `${r >> 4}-${g >> 4}-${b >> 4}`;
          const c = comptes.get(cle) ?? { n: 0, r: 0, g: 0, b: 0 };
          comptes.set(cle, { n: c.n + 1, r: c.r + r, g: c.g + g, b: c.b + b });
        }
        const meilleur = [...comptes.values()].sort((x, y) => y.n - x.n)[0];
        if (!meilleur) return resolve(null);
        const hex = [meilleur.r, meilleur.g, meilleur.b].map((x) => Math.round(x / meilleur.n).toString(16).padStart(2, "0")).join("");
        resolve(`#${hex}`);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

type Alerte = { texte: string; correction?: string } | null;

/** Texte choisi qui ne se lit pas sur ses fonds, avec la nuance la plus proche qui se lit */
function alerteTexte(texte: string, fonds: string[], message: string): Alerte {
  if (!texte || lisibleSur(fonds, texte)) return null;
  const fond = [...fonds].sort((a, b) => contraste(a, texte) - contraste(b, texte))[0];
  return { texte: message, correction: nuanceLisible(texte, fond) };
}

const REVENIR = "inline-flex items-center justify-center size-6 shrink-0 rounded-[5px] border-0 bg-transparent p-0 text-muted cursor-pointer hover:text-ink hover:bg-surface-3";

/** Une couleur sur une ligne : pastille (ouvre le sélecteur), ce qu’elle colore, code ; vide, elle suit sa valeur par défaut */
function Couleur({
  zone,
  libelle,
  nom,
  valeur,
  defaut,
  indication = "Par défaut",
  onChange,
}: {
  /** La partie de la page, pour les lecteurs d’écran : « Barre latérale » */
  zone: string;
  libelle: string;
  nom: Champ;
  valeur: string;
  /** Couleur appliquée quand le champ est vide */
  defaut: string;
  /** Ce que signifie un champ vide : « Par défaut », « Automatique », « Comme les espaces »… */
  indication?: string;
  onChange: (v: string) => void;
}) {
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const affichee = valeur || defaut;
  const complet = `${zone} : ${libelle.toLowerCase()}`;

  return (
    <div className="flex h-9 w-full items-center gap-1.5 rounded-[var(--radius-s)] border border-line-champ bg-surface pl-1.5 pr-1 @min-[640px]/apercu:w-[184px] focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25">
      <label className="relative flex h-full shrink-0 items-center gap-1.5 cursor-pointer text-[12.5px] text-muted hover:text-ink">
        <span className="size-6 rounded-[5px] border border-line shadow-[inset_0_0_0_1px_rgba(15,29,44,0.06)]" style={{ backgroundColor: affichee }} aria-hidden />
        <span aria-hidden>{libelle}</span>
        <input id={idCouleur(nom)} type="color" value={affichee} onChange={(e) => onChange(e.target.value)} aria-label={`Choisir : ${complet}`} className="absolute inset-0 size-full opacity-0 cursor-pointer" />
      </label>
      <input
        type="text"
        value={brouillon ?? valeur.toUpperCase()}
        onChange={(e) => {
          const t = e.target.value.trim();
          setBrouillon(t.toUpperCase());
          const m = HEX.exec(t);
          if (m) onChange(`#${m[1].toLowerCase()}`);
          else if (!t) onChange("");
        }}
        onBlur={() => setBrouillon(null)}
        placeholder={defaut.toUpperCase()}
        title={valeur ? undefined : indication}
        aria-label={`Code couleur : ${complet}`}
        spellCheck={false}
        autoComplete="off"
        maxLength={7}
        className="h-full w-0 min-w-0 flex-1 border-0 bg-transparent p-0 text-[12.5px] font-semibold tabular-nums uppercase text-ink placeholder:font-normal placeholder:text-muted outline-none!"
      />
      {valeur ? (
        <button type="button" onClick={() => onChange("")} title={`Revenir à : ${indication.toLowerCase()}`} aria-label={`${complet}, revenir à : ${indication.toLowerCase()}`} className={REVENIR}>
          <RotateCcw size={13} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

function Avertissement({ alerte, onCorriger }: { alerte: Alerte; onCorriger: (v: string) => void }) {
  if (!alerte) return null;
  const { texte, correction } = alerte;
  return (
    <span role="status" className="flex items-center gap-1.5 flex-wrap text-[12px] text-warn">
      <TriangleAlert size={13} className="shrink-0" aria-hidden /> {texte}
      {correction ? (
        <button type="button" onClick={() => onCorriger(correction)} className="inline-flex items-center gap-1.5 font-semibold text-ink underline bg-transparent border-0 p-0 cursor-pointer">
          <span className="size-3 rounded-sm border border-line" style={{ backgroundColor: correction }} aria-hidden /> Utiliser {correction.toUpperCase()}
        </button>
      ) : null}
    </span>
  );
}

const PASTILLE_NUMERO = "grid size-5 shrink-0 place-items-center rounded-full bg-[#16202b] text-[11px] font-bold leading-none text-white ring-2 ring-white";

/** Sur un écran étroit, un numéro sur l’aperçu remplace la flèche */
function Numero({ n, className }: { n: number; className: string }) {
  return (
    <span aria-hidden className={`absolute z-10 @min-[640px]/apercu:hidden ${PASTILLE_NUMERO} ${className}`}>
      {n}
    </span>
  );
}

/**
 * Un réglage à côté de l’aperçu, relié par une flèche à la partie qu’il change.
 * fleche : « bas » part du dessous du cadre, « haut » du dessus ; position et longueur sont des classes.
 */
function Repere({ n, titre, fleche, position, longueur, className = "", children }: { n: number; titre: string; fleche: "bas" | "haut"; position: string; longueur: string; className?: string; children: ReactNode }) {
  const bas = fleche === "bas";
  return (
    <div role="group" aria-label={titre} className={`relative min-w-0 rounded-[var(--radius-m)] border border-line bg-surface-2/60 px-2.5 pt-2 pb-2.5 ${className}`}>
      <span aria-hidden className={`pointer-events-none absolute z-10 hidden w-[3px] bg-[#16202b] shadow-[0_0_0_2px_#fff] @min-[640px]/apercu:block ${bas ? "top-full" : "bottom-full"} ${position} ${longueur}`}>
        <svg width="22" height="16" viewBox="0 0 22 16" className={`absolute left-1/2 max-w-none -translate-x-1/2 ${bas ? "top-full -mt-1" : "bottom-full -mb-1 rotate-180"}`}>
          <path d="M3 2.5h16L11 13.5z" fill="#16202b" stroke="#fff" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke" />
          <path d="M9.5 0h3v4h-3z" fill="#16202b" />
        </svg>
      </span>
      <span aria-hidden className="mb-1.5 flex items-center gap-1.5 text-[12.5px] leading-5 font-semibold text-ink">
        <span className={`@min-[640px]/apercu:hidden ${PASTILLE_NUMERO}`}>{n}</span>
        {titre}
      </span>
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  );
}

/** Colonne des modèles sur un écran peu haut : vignette et nom côte à côte, pour que tout reste visible */
const MODELE_COMPACT = "@min-[860px]/identite:[@media(max-height:860px)]:flex-row @min-[860px]/identite:[@media(max-height:860px)]:items-center @min-[860px]/identite:[@media(max-height:860px)]:[&>:first-child]:w-14 @min-[860px]/identite:[@media(max-height:860px)]:[&>:first-child]:h-8 @min-[860px]/identite:[@media(max-height:860px)]:[&>:first-child]:shrink-0";
const CHAMPS = "flex flex-col gap-2 @min-[640px]/apercu:flex-row @min-[640px]/apercu:flex-wrap @min-[640px]/apercu:items-center";
const COCHE = "flex items-center gap-2 text-[13px] text-ink cursor-pointer w-fit";
/** Réglages au-dessus et au-dessous du grand aperçu ; sur un écran étroit, l’aperçu passe en premier */
const CADRE_APERCU = "flex flex-col gap-3 @min-[640px]/apercu:gap-3.5";
const RANGEE = "flex flex-col gap-3 @min-[640px]/apercu:flex-row @min-[640px]/apercu:items-end";
const RANGEE_BAS = "flex flex-col gap-3 @min-[640px]/apercu:flex-row @min-[640px]/apercu:items-start @min-[640px]/apercu:justify-between";
const APERCU = "order-first @min-[640px]/apercu:order-none rounded-[var(--radius-m)] border border-line-champ overflow-hidden bg-white shadow-[var(--shadow)]";

/** Hauteur du logo (px) ; null : taille par défaut */
type Tailles = { evenements: number | null; menu: number | null };
const SANS_TAILLES: Tailles = { evenements: null, menu: null };

/** Échelle des aperçus par rapport aux vraies pages */
const ECHELLE_EVENEMENTS = 0.75;
const ECHELLE_MENU = 0.75;

function TailleLogo({ zone, valeur, bornes, onChange }: { zone: string; valeur: number | null; bornes: BornesLogo; onChange: (v: number | null) => void }) {
  const affichee = valeur ?? bornes.defaut;
  return (
    <div className="flex h-9 w-full items-center gap-2 @min-[640px]/apercu:w-[216px]">
      <input
        type="range"
        min={bornes.min}
        max={bornes.max}
        step={2}
        value={affichee}
        onChange={(e) => {
          const n = Number(e.target.value);
          onChange(n === bornes.defaut ? null : n);
        }}
        aria-label={`Taille du logo : ${zone}`}
        aria-valuetext={`${affichee} pixels`}
        className="w-0 min-w-0 flex-1 cursor-pointer accent-[var(--accent)]"
      />
      <span className="w-[48px] text-right text-[12.5px] font-semibold tabular-nums text-ink">{affichee} px</span>
      <button type="button" onClick={() => onChange(null)} title="Revenir à : par défaut" aria-label={`Taille du logo, ${zone}, revenir à : par défaut`} className={`${REVENIR} ${valeur === null ? "invisible" : ""}`}>
        <RotateCcw size={13} aria-hidden />
      </button>
    </div>
  );
}

const BOUTON_IMAGE = "inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-s)] border border-line-champ bg-surface px-2.5 text-[12.5px] font-semibold text-ink";
const AUCUN_FICHIER: File[] = [];
/** Image choisie mais pas encore enregistrée */
type ImageChoisie = { url: string; fichiers: File[] };

/** Image de fond des pages publiques : vignette, choix du fichier, retrait */
function ImageDeFond({ vue, choisie, retiree, gere, onChoisir, onRetirer }: { vue: string | null; choisie: ImageChoisie | null; retiree: boolean; gere: boolean; onChoisir: (i: ImageChoisie) => void; onRetirer: () => void }) {
  const champ = useRef<HTMLInputElement>(null);
  const { jetons } = useEnvois(choisie?.fichiers ?? AUCUN_FICHIER);
  return (
    <div className="flex min-h-9 items-center gap-2 flex-wrap">
      {vue ? (
        <span className="block h-9 w-16 shrink-0 overflow-hidden rounded-[5px] border border-line bg-surface-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={vue} alt="" className="size-full object-cover" />
        </span>
      ) : null}
      {gere ? (
        <label className={`${BOUTON_IMAGE} cursor-pointer hover:bg-surface-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent`}>
          <ImagePlus size={14} aria-hidden /> {vue ? "Remplacer" : "Ajouter une image"}
          <input
            ref={champ}
            type="file"
            name={jetons ? undefined : "imagePagesPubliques"}
            accept="image/*"
            aria-label={vue ? "Remplacer l’image de fond" : "Ajouter une image de fond"}
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onChoisir({ url: URL.createObjectURL(f), fichiers: [f] });
            }}
          />
        </label>
      ) : vue ? null : (
        <span className="text-[12.5px] text-muted">Aucune</span>
      )}
      <JetonsEnvoyes name="imagePagesPubliques" jetons={jetons} />
      {retiree ? <input type="hidden" name="retirerImagePagesPubliques" value="1" /> : null}
      {vue && gere ? (
        <button
          type="button"
          onClick={() => {
            if (champ.current) champ.current.value = "";
            onRetirer();
          }}
          className={`${BOUTON_IMAGE} cursor-pointer hover:border-bad hover:text-bad`}
        >
          <Trash2 size={14} aria-hidden /> Retirer
        </button>
      ) : null}
    </div>
  );
}

function Zone({ nom, libelle, clair = false, className = "", style, children }: { nom: Champ; libelle: string; clair?: boolean; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => ouvrir(nom)}
      title={`Changer : ${libelle}`}
      aria-label={`Changer la couleur : ${libelle}`}
      className={`relative border-0 p-0 m-0 text-left cursor-pointer outline-offset-[-2px] hover:outline-2 hover:outline-dashed focus-visible:outline-2 focus-visible:outline-accent ${clair ? "hover:outline-[#16202b]/45" : "hover:outline-white/80"} ${className}`}
      style={style}
    >
      {children}
    </button>
  );
}

export function ReglageCouleurs({
  initiales,
  logo,
  tailles: taillesInitiales,
  nom,
  nomLogo: nomLogoInitial,
  fond,
  apercuLogo,
  cadreLogo,
  gere,
}: {
  initiales: ValeursCouleurs;
  logo?: string | null;
  tailles: Tailles;
  /** Nom de la Chambre ; nomLogo : affiché à côté du logo dans la barre du haut des pages publiques */
  nom: string;
  nomLogo: boolean;
  /** Image de fond des pages publiques enregistrée */
  fond: string | null;
  /** Le logo affiché sur les pages (celui de la Chambre, ou celui par défaut) */
  apercuLogo: string;
  cadreLogo: CadreLogo | null;
  gere: boolean;
}) {
  const [v, setV] = useState<ValeursCouleurs>(initiales);
  const [tailles, setTailles] = useState<Tailles>(taillesInitiales);
  const [nomLogo, setNomLogo] = useState(nomLogoInitial);
  const [degradeMenu, setDegradeMenu] = useState(Boolean(initiales.couleurLaterale2));
  const [duLogo, setDuLogo] = useState<Theme | null>(null);
  const [imageChoisie, setImageChoisie] = useState<ImageChoisie | null>(null);
  const [imageRetiree, setImageRetiree] = useState(false);
  // Une fois l’image enregistrée, le choix en attente n’a plus lieu d’être
  const [fondConnu, setFondConnu] = useState(fond);
  if (fond !== fondConnu) {
    setFondConnu(fond);
    setImageChoisie(null);
    setImageRetiree(false);
  }
  const vueFond = imageChoisie?.url ?? (imageRetiree ? null : fond);
  const maj = (c: Champ) => (x: string) =>
    setV((o) => {
      // Chaque flèche ne change que sa partie : avant de toucher aux barres des espaces, les pages publiques qui les suivaient gardent leurs couleurs du moment
      const garder = c === "couleurHaut" ? { couleurEvenementHaut: pagesPubliques(o).couleurEvenementHaut } : c === "couleurLaterale" || c === "couleurLaterale2" ? { couleurEvenementPied: pagesPubliques(o).couleurEvenementPied, couleurEvenementPied2: pagesPubliques(o).couleurEvenementPied2 } : {};
      return { ...o, ...garder, [c]: x };
    });

  useEffect(() => {
    if (!logo) return;
    let actif = true;
    couleurDominante(logo).then((c) => {
      if (actif && c) setDuLogo(themeDuLogo(c));
    });
    return () => {
      actif = false;
    };
  }, [logo]);

  const modeles: Modele[] = [
    ...(duLogo ? [modele(duLogo)] : []),
    modele(PAR_DEFAUT),
    modeleClair(duLogo ?? PAR_DEFAUT),
    ...THEMES.map(modele),
  ];
  const appliquer = (m: Modele) => {
    setV({ ...VIDES, ...m.espaces, ...m.evenements });
    setDegradeMenu(Boolean(m.espaces.couleurLaterale2));
  };
  const modeleActif = (m: Modele) => Object.entries({ ...v, ...pagesPubliques(v) }).every(([k, x]) => k.startsWith("couleurTexte") || x === { ...m.espaces, ...m.evenements }[k as keyof (Espaces & Evenements)]);
  const modifie = (Object.keys(v) as Champ[]).some((k) => v[k] !== initiales[k]) || (Object.keys(tailles) as (keyof Tailles)[]).some((k) => tailles[k] !== taillesInitiales[k]) || nomLogo !== nomLogoInitial || vueFond !== fond;
  const bornesMenu = logoMenu(Boolean(logo));

  // Espaces
  const p = v.couleurPrincipale || PRINCIPALE_DEFAUT;
  const lateraleBas = degradeMenu && v.couleurLaterale2 ? v.couleurLaterale2 : "";
  const laterale = v.couleurLaterale ? degrade(v.couleurLaterale, lateraleBas || v.couleurLaterale) : LATERALE_DEFAUT;
  const haut = v.couleurHaut || HAUT_DEFAUT_FOND;
  const barres = { principale: v.couleurPrincipale, laterale: v.couleurLaterale, laterale2: lateraleBas, haut: v.couleurHaut };
  const auto = textesBarres(barres);
  const textes = textesBarres({ ...barres, texteLaterale: v.couleurTexteLaterale, texteHaut: v.couleurTexteHaut });
  const fondsMenu = fondsLaterale(v.couleurLaterale, lateraleBas);
  const menuClair = !lisibleSur(fondsMenu, BLANC);
  const hautClair = !lisibleSur(fondsHaut(v.couleurHaut), BLANC);

  // Pages publiques
  const pageEspaces = { haut: v.couleurHaut || null, pied: v.couleurLaterale || null, pied2: lateraleBas || null, principale: v.couleurPrincipale || null };
  const evenement = stylePagePublique(
    { haut: v.couleurEvenementHaut || null, pied: v.couleurEvenementPied || null, pied2: v.couleurEvenementPied2 || null },
    pageEspaces,
  );
  const texteHautEvenement = evenement.hautSombre ? BLANC : "#16202b";
  const textePiedEvenement = evenement.piedSombre ? BLANC : "#16202b";

  const miniature = ({ espaces: e }: Modele) => {
    const tp = e.couleurPrincipale || PRINCIPALE_DEFAUT;
    const tl = e.couleurLaterale ? degrade(e.couleurLaterale, e.couleurLaterale2 || e.couleurLaterale) : LATERALE_DEFAUT;
    const tt = textesBarres({ principale: e.couleurPrincipale, laterale: e.couleurLaterale, laterale2: e.couleurLaterale2, haut: e.couleurHaut });
    return (
      <span className="flex h-9 overflow-hidden rounded-[5px] border border-line/70" aria-hidden>
        <span className="w-[38%] flex flex-col gap-1 px-1 pt-2 shadow-[inset_-1px_0_0_rgba(15,29,44,0.08)]" style={{ background: tl }}>
          <span className="h-1 w-full rounded-full" style={{ background: tp }} />
          <span className="h-1 w-3/4 rounded-full" style={{ background: voile(tt.laterale, 70) }} />
          <span className="h-1 w-2/3 rounded-full" style={{ background: voile(tt.laterale, 70) }} />
        </span>
        <span className="flex-1 flex flex-col">
          <span className="h-2.5 flex items-center px-1 shadow-[inset_0_-1px_0_rgba(15,29,44,0.08)]" style={{ background: e.couleurHaut || HAUT_DEFAUT_FOND }}>
            <span className="h-1 w-5 rounded-full" style={{ background: voile(tt.haut, 60) }} />
          </span>
          <span className="flex-1 bg-white flex items-center px-1.5">
            <span className="h-2 w-6 rounded-sm" style={{ background: tp }} />
          </span>
        </span>
      </span>
    );
  };

  const alerteBlanc = (x: string, quoi: string): Alerte => (x && contraste(x, BLANC) < CONTRASTE_MIN ? { texte: `Le texte blanc ${quoi} sera peu lisible.`, correction: nuanceLisible(x) } : null);

  const envoyees: Record<Champ, string> = {
    ...v,
    couleurLaterale2: v.couleurLaterale ? lateraleBas : "",
    couleurEvenementPied2: v.couleurEvenementPied ? v.couleurEvenementPied2 : "",
  };

  return (
    // React remet à zéro un formulaire envoyé, cases et curseurs compris, alors que leur état vit ici
    <form action={enregistrerCouleurs} onReset={(e) => e.preventDefault()}>
      {(Object.keys(envoyees) as Champ[]).map((k) => (
        <input key={k} type="hidden" name={k} value={envoyees[k]} />
      ))}
      <input type="hidden" name="tailleLogoMenu" value={tailles.menu ?? ""} />
      <input type="hidden" name="tailleLogoEvenements" value={tailles.evenements ?? ""} />
      <input type="hidden" name="nomLogoEvenements" value={nomLogo ? "1" : "0"} />

      {/* overflow-clip et non hidden : les modèles et « Enregistrer » restent à l’écran pendant le défilement */}
      <Card className="@container/identite p-0 overflow-clip">
        <fieldset disabled={!gere} className="m-0 p-0 border-0 min-w-0">
          {gere ? null : (
            <p className="m-0 flex items-center gap-2 px-4 sm:px-5 py-2.5 border-b border-line text-[13px] text-muted">
              <Lock size={14} aria-hidden /> Réservé aux admins.
            </p>
          )}

          <div className="@min-[860px]/identite:grid @min-[860px]/identite:grid-cols-[188px_minmax(0,1fr)]">
            <div className="border-b border-line px-4 py-4 @min-[860px]/identite:border-b-0 @min-[860px]/identite:border-r">
              <div className="lg:sticky lg:top-[84px]">
                <h2 id="identite-modeles" className="m-0 mb-2.5 text-[15px] leading-6">Modèles</h2>
                <div role="group" aria-labelledby="identite-modeles" className="grid gap-1.5 grid-cols-[repeat(auto-fit,minmax(90px,1fr))] @min-[860px]/identite:grid-cols-1 @min-[860px]/identite:[@media(max-height:860px)]:gap-1">
                  {modeles.map((m) => {
                    const actif = modeleActif(m);
                    return (
                      <button
                        key={m.nom}
                        type="button"
                        onClick={() => appliquer(m)}
                        aria-pressed={actif}
                        className={`relative flex min-w-0 flex-col gap-1 ${MODELE_COMPACT} rounded-[var(--radius-s)] border bg-surface p-1 text-left cursor-pointer transition-[border-color,box-shadow] ${actif ? "border-accent ring-2 ring-accent/25" : "border-line hover:border-faint"}`}
                      >
                        {miniature(m)}
                        <span className="px-0.5 text-[12px] leading-4 font-semibold text-ink truncate">{m.nom}</span>
                        {actif ? (
                          <span className="absolute -top-1.5 -right-1.5 grid size-4 place-items-center rounded-full bg-accent text-white" aria-hidden>
                            <Check size={10} strokeWidth={3} />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="min-w-0">
              <section aria-labelledby="identite-espaces" className="@container/apercu px-4 sm:px-5 py-4">
                <h2 id="identite-espaces" className="m-0 mb-2.5 text-[15px] leading-6">Espaces</h2>
                <div className={CADRE_APERCU}>
                  <div className={RANGEE}>
                    <Repere n={1} titre="Logo" fleche="bas" position="left-1/2 -ml-px" longueur="h-[18px]" className="@min-[640px]/apercu:w-[26%] @min-[640px]/apercu:min-w-[238px]">
                      <TailleLogo zone="espaces" valeur={tailles.menu} bornes={bornesMenu} onChange={(t) => setTailles((x) => ({ ...x, menu: t }))} />
                    </Repere>
                    <Repere n={2} titre="Barre du haut" fleche="bas" position="left-[300px]" longueur="h-[30px]">
                      <div className={CHAMPS}>
                        <Couleur zone="Barre du haut" libelle="Fond" nom="couleurHaut" valeur={v.couleurHaut} defaut={HAUT_DEFAUT_FOND} onChange={maj("couleurHaut")} />
                        <Couleur zone="Barre du haut" libelle="Texte" nom="couleurTexteHaut" valeur={v.couleurTexteHaut} defaut={auto.haut} indication="Automatique" onChange={maj("couleurTexteHaut")} />
                      </div>
                      <Avertissement alerte={alerteTexte(v.couleurTexteHaut, fondsHaut(v.couleurHaut), "Le texte sera peu lisible sur cette barre.")} onCorriger={maj("couleurTexteHaut")} />
                    </Repere>
                  </div>

                  <div className={`${APERCU} flex min-h-[300px] @min-[640px]/apercu:min-h-[420px]`}>
                    <Zone
                      nom="couleurLaterale"
                      libelle="barre latérale"
                      clair={menuClair}
                      className={`w-[34%] @min-[640px]/apercu:w-[26%] @min-[640px]/apercu:min-w-[238px] shrink-0 p-2.5 @min-[640px]/apercu:px-4 pt-5! flex flex-col gap-1 ${menuClair ? "shadow-[inset_-1px_0_0_rgba(15,29,44,0.1)]" : ""}`}
                      style={{ background: laterale, color: textes.laterale }}
                    >
                      <Numero n={1} className="top-1.5 left-1.5" />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={logo || "/marque/logo-blanc.png"}
                        alt=""
                        className="block mx-auto shrink-0 w-auto max-w-full object-contain"
                        style={{ height: Math.round(tailleLogo(tailles.menu, bornesMenu) * ECHELLE_MENU) }}
                      />
                      <span className="mt-3 px-1 text-[10px] font-semibold tracking-[0.14em] uppercase" style={{ color: voile(textes.laterale, 60) }}>
                        Membres
                      </span>
                      <span className="h-8 rounded-md flex items-center gap-2 px-2.5 text-[12.5px] font-semibold text-white shrink-0" style={{ background: p }}>
                        <Users size={14} className="shrink-0" aria-hidden /> <span className="truncate">Membres</span>
                      </span>
                      <span className="mt-2 px-1 text-[10px] font-semibold tracking-[0.14em] uppercase" style={{ color: voile(textes.laterale, 60) }}>
                        Activités
                      </span>
                      <span className="h-8 rounded-md flex items-center gap-2 px-2.5 text-[12.5px] shrink-0" style={{ color: voile(textes.laterale, 82) }}>
                        <CalendarDays size={14} className="shrink-0" aria-hidden /> <span className="truncate">Événements</span>
                      </span>
                      <span className="h-8 rounded-md hidden @min-[640px]/apercu:flex items-center gap-2 px-2.5 text-[12.5px] shrink-0" style={{ color: voile(textes.laterale, 82) }}>
                        <Gift size={14} className="shrink-0" aria-hidden /> <span className="truncate">Offres &amp; promotions</span>
                      </span>
                      <span className="relative mt-auto flex items-center gap-2 pt-2.5 border-t" style={{ borderColor: voile(textes.laterale, 18) }}>
                        <Numero n={3} className="-top-2.5 -right-1" />
                        <span className="size-7 rounded-full shrink-0" style={{ background: voile(textes.laterale, 22) }} />
                        <span className="text-[12px] font-semibold truncate">Votre nom</span>
                      </span>
                    </Zone>
                    <div className="flex-1 min-w-0 flex flex-col">
                      <Zone
                        nom="couleurHaut"
                        libelle="barre du haut"
                        clair={hautClair}
                        className="h-14 shrink-0 flex items-center gap-2.5 px-4 border-b"
                        style={{ background: haut, color: textes.haut, borderColor: voile(textes.haut, 12) }}
                      >
                        <Numero n={2} className="-bottom-2.5 left-1/2" />
                        <span className="h-8 flex-1 max-w-[260px] rounded-md border flex items-center gap-2 px-2.5 text-[12px]" style={{ borderColor: voile(textes.haut, 22), background: voile(textes.haut, 8), color: voile(textes.haut, 65) }}>
                          <Search size={13} className="shrink-0" aria-hidden /> <span className="truncate">Rechercher…</span>
                        </span>
                        <Bell size={16} className="ml-auto shrink-0" style={{ color: voile(textes.haut, 78) }} aria-hidden />
                        <span className="size-7 shrink-0 rounded-full" style={{ background: voile(textes.haut, 22) }} />
                      </Zone>
                      <div className="flex-1 min-h-0 p-4 @min-[640px]/apercu:p-5 flex flex-col gap-3">
                        <span className="text-[18px] @min-[640px]/apercu:text-[22px] leading-tight font-bold text-[#16202b]">
                          Gestion des <i style={{ color: p }}>membres</i>
                        </span>
                        <div className="flex-1 flex flex-col rounded-[var(--radius-s)] border border-line">
                          {[64, 48, 56].map((l, i) => (
                            <span key={l} className={`flex items-center gap-3 border-b border-line px-3 py-2.5 ${i === 2 ? "hidden @min-[640px]/apercu:flex" : ""}`}>
                              <span className="size-7 shrink-0 rounded-md bg-[#eef2f6]" />
                              <span className="h-2 rounded-full bg-[#e3e9ef]" style={{ width: `${l - 20}%` }} />
                              <span className="ml-auto shrink-0 text-[12px] font-semibold" style={{ color: p }}>Ouvrir</span>
                            </span>
                          ))}
                          <span className="mt-auto flex justify-end p-3">
                            <Zone nom="couleurPrincipale" libelle="boutons et liens" clair className="h-9 w-[124px] rounded-[var(--radius-s)] text-center! text-[11.5px] font-bold tracking-[0.08em] uppercase text-white" style={{ backgroundImage: degradeBouton(p) }}>
                              <Numero n={4} className="-top-2 -left-2" />
                              Enregistrer
                            </Zone>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className={RANGEE_BAS}>
                    <Repere n={3} titre="Barre latérale" fleche="haut" position="left-[180px]" longueur="h-[34px]">
                      <div className={CHAMPS}>
                        <Couleur zone="Barre latérale" libelle={v.couleurLaterale && degradeMenu ? "Haut" : "Fond"} nom="couleurLaterale" valeur={v.couleurLaterale} defaut={LATERALE_DEFAUT_HAUT} onChange={maj("couleurLaterale")} />
                        {v.couleurLaterale && degradeMenu ? (
                          <Couleur zone="Barre latérale" libelle="Bas" nom="couleurLaterale2" valeur={v.couleurLaterale2} defaut={v.couleurLaterale} indication="Comme en haut" onChange={maj("couleurLaterale2")} />
                        ) : null}
                        <Couleur zone="Barre latérale" libelle="Texte" nom="couleurTexteLaterale" valeur={v.couleurTexteLaterale} defaut={auto.laterale} indication="Automatique" onChange={maj("couleurTexteLaterale")} />
                        {v.couleurLaterale ? (
                          <label className={`${COCHE} h-9`}>
                            <input
                              type="checkbox"
                              checked={degradeMenu}
                              onChange={(e) => {
                                setDegradeMenu(e.target.checked);
                                if (!e.target.checked) maj("couleurLaterale2")("");
                              }}
                              className="size-4 accent-[var(--accent)]"
                            />
                            Dégradé
                          </label>
                        ) : null}
                      </div>
                      <Avertissement alerte={alerteTexte(v.couleurTexteLaterale, fondsMenu, "Le texte sera peu lisible sur cette barre.")} onCorriger={maj("couleurTexteLaterale")} />
                    </Repere>
                    <Repere n={4} titre="Boutons et liens" fleche="haut" position="right-[94px]" longueur="h-[36px]" className="@min-[640px]/apercu:shrink-0 @min-[640px]/apercu:max-w-[240px]">
                      <Couleur zone="Boutons et liens" libelle="Fond" nom="couleurPrincipale" valeur={v.couleurPrincipale} defaut={PRINCIPALE_DEFAUT} onChange={maj("couleurPrincipale")} />
                      <Avertissement alerte={alerteBlanc(v.couleurPrincipale, "des boutons")} onCorriger={maj("couleurPrincipale")} />
                    </Repere>
                  </div>
                </div>
              </section>

              <section aria-labelledby="identite-pages" className="@container/apercu border-t border-line px-4 sm:px-5 py-4">
                <h2 id="identite-pages" className="m-0 mb-2.5 text-[15px] leading-6">Pages publiques</h2>
                <div className={CADRE_APERCU}>
                  <div className={RANGEE}>
                    <Repere n={1} titre="Logo" fleche="bas" position="left-10" longueur="h-[12px]">
                      <div className={`${CHAMPS} @min-[640px]/apercu:gap-x-4`}>
                        <TailleLogo zone="pages publiques" valeur={tailles.evenements} bornes={LOGO_EVENEMENTS} onChange={(t) => setTailles((x) => ({ ...x, evenements: t }))} />
                        <label className={`${COCHE} h-9`}>
                          <input type="checkbox" checked={nomLogo} onChange={(e) => setNomLogo(e.target.checked)} className="size-4 accent-[var(--accent)]" />
                          Nom à côté du logo
                        </label>
                      </div>
                    </Repere>
                    <Repere n={2} titre="Barre du haut" fleche="bas" position="left-10" longueur="h-[12px]">
                      <Couleur zone="Barre du haut des pages publiques" libelle="Fond" nom="couleurEvenementHaut" valeur={v.couleurEvenementHaut} defaut={v.couleurHaut || HAUT_DEFAUT_FOND} indication="Comme les espaces" onChange={maj("couleurEvenementHaut")} />
                    </Repere>
                  </div>

                  <div className={`${APERCU} flex flex-col`}>
                    <Zone nom="couleurEvenementHaut" libelle="barre du haut des pages publiques" clair={!evenement.hautSombre} className="min-h-[60px] py-2.5 shrink-0 flex items-center gap-3 px-4 @min-[640px]/apercu:px-6 shadow-[0_1px_0_rgba(15,29,44,0.08)]" style={{ background: evenement.fondHaut, color: texteHautEvenement }}>
                      <Numero n={1} className="top-1 left-1" />
                      <Numero n={2} className="-bottom-2.5 left-1/2" />
                      <LogoRogne src={apercuLogo} alt="" cadre={cadreLogo} hauteur={`${Math.round(tailleLogo(tailles.evenements, LOGO_EVENEMENTS) * ECHELLE_EVENEMENTS)}px`} aspectMax={5.5} />
                      {nomLogo && nom ? <span className="min-w-0 truncate text-[14px] font-bold">{nom}</span> : null}
                      <span className="ml-auto shrink-0 rounded-[8px] px-3 py-2 text-[12px] font-medium" style={evenement.boutonClair ? { background: BLANC, color: evenement.bouton } : { background: evenement.bouton, color: BLANC }}>
                        Devenir membre
                      </span>
                    </Zone>
                    <div className={`relative flex min-h-[220px] @min-[640px]/apercu:min-h-[270px] items-center justify-center bg-cover bg-center px-5 py-7 ${vueFond ? "" : "bg-white"}`} style={vueFond ? { backgroundImage: `linear-gradient(${VOILE_FOND},${VOILE_FOND}),url("${vueFond}")` } : undefined}>
                      <Numero n={4} className="top-2 right-2" />
                      <div className={`flex w-full max-w-[560px] gap-4 items-start rounded-[12px] bg-white p-5 ${vueFond ? "shadow-[0_18px_40px_-18px_rgb(0_0_0/0.6)]" : "border border-line"}`}>
                        <span className="flex flex-col items-center justify-center size-14 rounded-md border border-line shrink-0">
                          <span className="text-[19px] font-bold leading-none text-[#16202b]">15</span>
                          <span className="mt-1 text-[10px] font-semibold tracking-[0.1em] uppercase" style={{ color: p }}>
                            Janv
                          </span>
                        </span>
                        <span className="flex-1 min-w-0 flex flex-col gap-2.5">
                          <span className="text-[18px] leading-tight font-bold text-[#16202b]">Soirée de fin d’année</span>
                          <span className="h-2 w-full rounded-full bg-[#eef2f6]" />
                          <span className="h-2 w-4/5 rounded-full bg-[#eef2f6]" />
                          <span className="self-start mt-1.5 rounded-[8px] px-4 py-2 text-[12px] font-medium text-white" style={{ backgroundImage: degradeBouton(p) }}>
                            S’inscrire
                          </span>
                        </span>
                      </div>
                    </div>
                    <Zone nom="couleurEvenementPied" libelle="pied de page des pages publiques" clair={!evenement.piedSombre} className="h-[72px] shrink-0 flex flex-col items-center justify-center gap-2 px-4" style={{ background: evenement.fondPied, color: textePiedEvenement }}>
                      <Numero n={3} className="top-1 left-1" />
                      <span className="max-w-[60%] truncate text-[13px] font-bold">{nom}</span>
                      <span className="h-1.5 w-32 rounded-full" style={{ background: voile(textePiedEvenement, 45) }} />
                    </Zone>
                  </div>

                  <div className={RANGEE_BAS}>
                    <Repere n={3} titre="Pied de page" fleche="haut" position="left-10" longueur="h-[30px]">
                      <div className={CHAMPS}>
                        <Couleur
                          zone="Pied de page"
                          libelle={v.couleurEvenementPied ? "Gauche" : "Fond"}
                          nom="couleurEvenementPied"
                          valeur={v.couleurEvenementPied}
                          defaut={v.couleurLaterale || LATERALE_DEFAUT_HAUT}
                          indication="Comme les espaces"
                          onChange={(x) => setV((o) => ({ ...o, couleurEvenementPied: x, couleurEvenementPied2: x ? o.couleurEvenementPied2 : "" }))}
                        />
                        {v.couleurEvenementPied ? (
                          <Couleur zone="Pied de page" libelle="Droite" nom="couleurEvenementPied2" valeur={v.couleurEvenementPied2} defaut={v.couleurEvenementPied} indication="Comme à gauche" onChange={maj("couleurEvenementPied2")} />
                        ) : null}
                      </div>
                    </Repere>
                    <Repere n={4} titre="Image de fond" fleche="haut" position="right-8" longueur="h-[108px]" className="@min-[640px]/apercu:shrink-0">
                      <ImageDeFond
                        key={fond ?? ""}
                        vue={vueFond}
                        choisie={imageChoisie}
                        retiree={imageRetiree && !imageChoisie}
                        gere={gere}
                        onChoisir={setImageChoisie}
                        onRetirer={() => {
                          setImageChoisie(null);
                          setImageRetiree(true);
                        }}
                      />
                    </Repere>
                  </div>
                </div>
              </section>
            </div>
          </div>

          {gere ? (
            // À droite, la place de la bulle d’aide
            <div className="z-20 flex items-center justify-between gap-x-4 gap-y-2.5 flex-wrap border-t border-line bg-surface-2 px-4 sm:pl-5 sm:pr-16 py-3 lg:sticky lg:bottom-0">
              <button
                type="button"
                onClick={() => {
                  setV(VIDES);
                  setDegradeMenu(false);
                  setTailles(SANS_TAILLES);
                  setNomLogo(true);
                  setImageChoisie(null);
                  setImageRetiree(true);
                }}
                className="inline-flex items-center gap-1.5 py-1 text-[12.5px] font-semibold text-muted hover:text-ink cursor-pointer bg-transparent border-0 px-0"
              >
                <RotateCcw size={13} aria-hidden /> Tout remettre par défaut
              </button>
              <span className="ml-auto flex items-center gap-3">
                {modifie ? <span className="rounded-full bg-warn-soft px-2 py-0.5 text-[11.5px] font-semibold text-warn">Non enregistré</span> : null}
                <SubmitButton sm pendingLabel="Enregistrement…"><Save size={14} aria-hidden /> Enregistrer</SubmitButton>
              </span>
            </div>
          ) : null}
        </fieldset>
      </Card>
    </form>
  );
}
