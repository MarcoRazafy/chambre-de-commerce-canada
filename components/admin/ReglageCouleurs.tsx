"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Check, ImagePlus, Lock, RotateCcw, Save, Trash2, TriangleAlert } from "lucide-react";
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

const CHAMPS_EVENEMENTS = ["couleurEvenementHaut", "couleurEvenementPied", "couleurEvenementPied2"] as const;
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
  /** Ce que signifie un champ vide : « Par défaut », « Automatique », « Espaces »… */
  indication?: string;
  onChange: (v: string) => void;
}) {
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const affichee = valeur || defaut;
  const complet = `${zone} : ${libelle.toLowerCase()}`;

  return (
    <div className="flex h-9 min-w-0 items-center gap-1.5 rounded-[var(--radius-s)] border border-line-champ bg-surface pl-1.5 pr-1 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25">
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
        placeholder={indication}
        title={valeur ? undefined : `${indication} · ${defaut.toUpperCase()}`}
        aria-label={`Code couleur : ${complet}`}
        spellCheck={false}
        autoComplete="off"
        maxLength={7}
        className="h-full w-0 min-w-0 flex-1 border-0 bg-transparent p-0 text-[12.5px] font-semibold tabular-nums uppercase text-ink placeholder:normal-case placeholder:font-normal placeholder:text-faint outline-none!"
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

/** Une zone de la page et ses réglages, sur une ligne (les réglages s’empilent quand la colonne est étroite) */
function Ligne({ titre, children }: { titre: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-3 border-t border-line py-2.5 first:border-t-0 first:pt-0 last:pb-0 @min-[440px]:grid-cols-[112px_minmax(0,1fr)]">
      <span id={id} className="flex min-h-9 items-center self-start text-[13px] leading-tight font-semibold text-ink">
        {titre}
      </span>
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </div>
  );
}

const PAIRE = "grid gap-2 @min-[440px]:grid-cols-2";
const COCHE = "flex items-center gap-2 text-[13px] text-ink cursor-pointer w-fit";

/** Hauteur du logo (px) ; null : taille par défaut */
type Tailles = { evenements: number | null; menu: number | null };
const SANS_TAILLES: Tailles = { evenements: null, menu: null };
/** Les deux parties du thème, l’une sous l’autre ; evenements : les pages publiques (événements, membres, connexion et inscription) */
type PageTheme = "espaces" | "evenements";

/** L’aperçu est à peu près à demi-échelle des vraies pages */
const ECHELLE_EVENEMENTS = 0.6;
const ECHELLE_MENU = 0.4;

function TailleLogo({ valeur, bornes, onChange }: { valeur: number | null; bornes: BornesLogo; onChange: (v: number | null) => void }) {
  const affichee = valeur ?? bornes.defaut;
  return (
    <div className="flex h-9 items-center gap-2.5">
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
        aria-label="Taille du logo"
        aria-valuetext={`${affichee} pixels`}
        className="w-0 min-w-0 flex-1 cursor-pointer accent-[var(--accent)]"
      />
      <span className="w-[48px] text-right text-[12.5px] font-semibold tabular-nums text-ink">{affichee} px</span>
      <button type="button" onClick={() => onChange(null)} title="Revenir à : par défaut" aria-label="Taille du logo, revenir à : par défaut" className={`${REVENIR} ${valeur === null ? "invisible" : ""}`}>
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

function Zone({ nom, libelle, clair = false, avant, className = "", style, children }: { nom: Champ; libelle: string; clair?: boolean; /** Affiche d’abord le réglage, s’il est replié */ avant?: () => void; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => {
        avant?.();
        ouvrir(nom);
      }}
      title={`Changer : ${libelle}`}
      aria-label={`Changer la couleur : ${libelle}`}
      className={`border-0 p-0 m-0 text-left cursor-pointer outline-offset-[-2px] hover:outline-2 hover:outline-dashed focus-visible:outline-2 focus-visible:outline-accent ${clair ? "hover:outline-[#16202b]/45" : "hover:outline-white/80"} ${className}`}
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
  /** Pages publiques réglées à part ; sinon elles suivent les espaces et leurs couleurs restent repliées */
  const [aPart, setAPart] = useState(() => CHAMPS_EVENEMENTS.some((k) => initiales[k]));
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
  const maj = (c: Champ) => (x: string) => setV((o) => ({ ...o, [c]: x }));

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
  const partie = (m: Modele, onglet: PageTheme) => (onglet === "espaces" ? m.espaces : m.evenements);
  const appliquer = (m: Modele, onglet: PageTheme) => {
    if (onglet === "espaces") {
      // Les parties qui suivent les espaces (champs vides) suivent ; celles choisies à la main ne bougent pas
      setV((o) => ({ ...o, ...m.espaces, couleurTexteLaterale: "", couleurTexteHaut: "" }));
      setDegradeMenu(Boolean(m.espaces.couleurLaterale2));
    } else setV((o) => ({ ...o, ...m.evenements }));
  };
  const suivre = () => {
    setAPart(false);
    setV((o) => ({ ...o, ...Object.fromEntries(CHAMPS_EVENEMENTS.map((k) => [k, ""])) }));
  };
  const deplier = () => flushSync(() => setAPart(true));
  const modeleActif = (m: Modele, onglet: PageTheme) => Object.entries(partie(m, onglet)).every(([k, x]) => v[k as Champ] === x);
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

  const miniature = (m: Modele, onglet: PageTheme) => {
    if (onglet === "espaces") {
      const e = m.espaces;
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
    }
    const se = stylePagePublique(
      { haut: m.evenements.couleurEvenementHaut || null, pied: m.evenements.couleurEvenementPied || null, pied2: m.evenements.couleurEvenementPied2 || null },
      pageEspaces,
    );
    return (
      <span className="flex h-9 flex-col overflow-hidden rounded-[5px] border border-line/70" aria-hidden>
        <span className="h-2.5 shrink-0 flex items-center justify-end px-1 shadow-[inset_0_-1px_0_rgba(15,29,44,0.08)]" style={{ background: se.fondHaut }}>
          <span className="h-1.5 w-4 rounded-sm" style={{ background: se.boutonClair ? BLANC : se.bouton }} />
        </span>
        <span className="flex-1 bg-white flex items-center px-1.5">
          <span className="h-1.5 w-10 rounded-full bg-[#e3e9ef]" />
        </span>
        <span className="h-2.5 shrink-0" style={{ background: se.fondPied }} />
      </span>
    );
  };

  const alerteBlanc = (x: string, quoi: string): Alerte => (x && contraste(x, BLANC) < CONTRASTE_MIN ? { texte: `Le texte blanc ${quoi} sera peu lisible.`, correction: nuanceLisible(x) } : null);

  const envoyees: Record<Champ, string> = {
    ...v,
    couleurLaterale2: v.couleurLaterale ? lateraleBas : "",
    couleurEvenementPied2: v.couleurEvenementPied ? v.couleurEvenementPied2 : "",
  };

  const choixModele = (onglet: PageTheme) => (
    <div role="group" aria-label="Modèles" className="grid gap-1.5 grid-cols-[repeat(auto-fit,minmax(90px,1fr))]">
      {modeles.map((m) => {
        const actif = modeleActif(m, onglet);
        return (
          <button
            key={m.nom}
            type="button"
            onClick={() => appliquer(m, onglet)}
            aria-pressed={actif}
            className={`relative flex min-w-0 flex-col gap-1 rounded-[var(--radius-s)] border bg-surface p-1 text-left cursor-pointer transition-[border-color,box-shadow] ${actif ? "border-accent ring-2 ring-accent/25" : "border-line hover:border-faint"}`}
          >
            {miniature(m, onglet)}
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
  );

  const deuxColonnes = "grid gap-x-6 gap-y-4 @min-[720px]:grid-cols-[minmax(0,1fr)_minmax(360px,0.7fr)]";

  return (
    // React remet à zéro un formulaire envoyé, cases et curseurs compris, alors que leur état vit ici
    <form action={enregistrerCouleurs} onReset={(e) => e.preventDefault()}>
      {(Object.keys(envoyees) as Champ[]).map((k) => (
        <input key={k} type="hidden" name={k} value={envoyees[k]} />
      ))}
      <input type="hidden" name="tailleLogoMenu" value={tailles.menu ?? ""} />
      <input type="hidden" name="tailleLogoEvenements" value={tailles.evenements ?? ""} />
      <input type="hidden" name="nomLogoEvenements" value={nomLogo ? "1" : "0"} />

      <Card className="@container p-0 overflow-hidden">
        <fieldset disabled={!gere} className="m-0 p-0 border-0 min-w-0">
          {gere ? null : (
            <p className="m-0 flex items-center gap-2 px-4 sm:px-5 py-2.5 border-b border-line text-[13px] text-muted">
              <Lock size={14} aria-hidden /> Réservé aux admins.
            </p>
          )}

          <section aria-labelledby="identite-espaces" className="flex flex-col gap-4 px-4 sm:px-5 py-4">
            <h2 id="identite-espaces" className="m-0 text-[15px] leading-6">Espaces</h2>
            {choixModele("espaces")}
            <div className={deuxColonnes}>
              <div className="@container min-w-0">
                <Ligne titre="Boutons et liens">
                  <div className={PAIRE}>
                    <Couleur zone="Boutons et liens" libelle="Fond" nom="couleurPrincipale" valeur={v.couleurPrincipale} defaut={PRINCIPALE_DEFAUT} onChange={maj("couleurPrincipale")} />
                  </div>
                  <Avertissement alerte={alerteBlanc(v.couleurPrincipale, "des boutons")} onCorriger={maj("couleurPrincipale")} />
                </Ligne>
                <Ligne titre="Barre latérale">
                  <div className={PAIRE}>
                    <Couleur zone="Barre latérale" libelle="Fond" nom="couleurLaterale" valeur={v.couleurLaterale} defaut={LATERALE_DEFAUT_HAUT} onChange={maj("couleurLaterale")} />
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
                    {v.couleurLaterale && degradeMenu ? (
                      <Couleur zone="Barre latérale" libelle="Bas" nom="couleurLaterale2" valeur={v.couleurLaterale2} defaut={v.couleurLaterale} indication="Comme en haut" onChange={maj("couleurLaterale2")} />
                    ) : null}
                  </div>
                  <Avertissement alerte={alerteTexte(v.couleurTexteLaterale, fondsMenu, "Le texte sera peu lisible sur cette barre.")} onCorriger={maj("couleurTexteLaterale")} />
                </Ligne>
                <Ligne titre="Barre du haut">
                  <div className={PAIRE}>
                    <Couleur zone="Barre du haut" libelle="Fond" nom="couleurHaut" valeur={v.couleurHaut} defaut={HAUT_DEFAUT_FOND} onChange={maj("couleurHaut")} />
                    <Couleur zone="Barre du haut" libelle="Texte" nom="couleurTexteHaut" valeur={v.couleurTexteHaut} defaut={auto.haut} indication="Automatique" onChange={maj("couleurTexteHaut")} />
                  </div>
                  <Avertissement alerte={alerteTexte(v.couleurTexteHaut, fondsHaut(v.couleurHaut), "Le texte sera peu lisible sur cette barre.")} onCorriger={maj("couleurTexteHaut")} />
                </Ligne>
                <Ligne titre="Taille du logo">
                  <TailleLogo valeur={tailles.menu} bornes={bornesMenu} onChange={(t) => setTailles((x) => ({ ...x, menu: t }))} />
                </Ligne>
              </div>
              <div className="rounded-[var(--radius-m)] border border-line overflow-hidden flex h-full min-h-[232px] bg-white">
                <Zone
                  nom="couleurLaterale"
                  libelle="barre latérale"
                  clair={menuClair}
                  className={`w-[34%] p-2.5 flex flex-col gap-1 ${menuClair ? "shadow-[inset_-1px_0_0_rgba(15,29,44,0.1)]" : ""}`}
                  style={{ background: laterale, color: textes.laterale }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logo || "/marque/logo-blanc.png"}
                    alt=""
                    className="block mx-auto shrink-0 w-auto max-w-full object-contain"
                    style={{ height: Math.round(tailleLogo(tailles.menu, bornesMenu) * ECHELLE_MENU) }}
                  />
                  <span className="mt-2 text-[9px] font-semibold tracking-[0.14em] uppercase" style={{ color: voile(textes.laterale, 50) }}>
                    Membres
                  </span>
                  <span className="h-6 rounded-md flex items-center px-2 text-[10.5px] font-semibold text-white shrink-0" style={{ background: p }}>
                    Membres
                  </span>
                  <span className="h-6 rounded-md flex items-center px-2 text-[10.5px] shrink-0" style={{ color: voile(textes.laterale, 78) }}>
                    Événements
                  </span>
                  <span className="mt-auto flex items-center gap-1.5 pt-2 border-t" style={{ borderColor: voile(textes.laterale, 18) }}>
                    <span className="size-5 rounded-full shrink-0" style={{ background: voile(textes.laterale, 22) }} />
                    <span className="text-[10.5px] font-semibold truncate">Votre nom</span>
                  </span>
                </Zone>
                <div className="flex-1 min-w-0 flex flex-col">
                  <Zone
                    nom="couleurHaut"
                    libelle="barre du haut"
                    clair={hautClair}
                    className="h-10 flex items-center gap-2 px-3 border-b"
                    style={{ background: haut, color: textes.haut, borderColor: voile(textes.haut, 12) }}
                  >
                    <span className="h-6 flex-1 max-w-[150px] rounded-md border flex items-center px-2 text-[10px]" style={{ borderColor: voile(textes.haut, 22), background: voile(textes.haut, 8), color: voile(textes.haut, 55) }}>
                      Rechercher…
                    </span>
                    <span className="ml-auto size-5 rounded-md" style={{ background: voile(textes.haut, 16) }} />
                    <span className="size-6 rounded-full" style={{ background: voile(textes.haut, 22) }} />
                  </Zone>
                  <div className="p-4 flex flex-col gap-3 items-start">
                    <span className="text-[17px] font-bold text-[#16202b]">
                      Gestion des <i style={{ color: p }}>membres</i>
                    </span>
                    <span className="text-[12px] text-[#5b6b7a]">
                      Un <span style={{ color: p }} className="font-semibold">lien</span> dans le texte
                    </span>
                    <Zone nom="couleurPrincipale" libelle="couleur principale" clair className="rounded-[5px] px-3.5 py-2 text-[10.5px] font-bold tracking-[0.09em] uppercase text-white" style={{ backgroundImage: degradeBouton(p) }}>
                      Enregistrer
                    </Zone>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section aria-labelledby="identite-pages" className="flex flex-col gap-4 border-t border-line px-4 sm:px-5 py-4">
            <div className="flex items-center justify-between gap-x-4 gap-y-1.5 flex-wrap">
              <h2 id="identite-pages" className="m-0 text-[15px] leading-6">Pages publiques</h2>
              <label className={COCHE}>
                <input type="checkbox" checked={!aPart} onChange={(e) => (e.target.checked ? suivre() : setAPart(true))} className="size-4 accent-[var(--accent)]" />
                Mêmes couleurs que les espaces
              </label>
            </div>
            {aPart ? choixModele("evenements") : null}
            <div className={deuxColonnes}>
              <div className="@container min-w-0">
                {aPart ? (
                  <>
                    <Ligne titre="Barre du haut">
                      <div className={PAIRE}>
                        <Couleur zone="Barre du haut des pages publiques" libelle="Fond" nom="couleurEvenementHaut" valeur={v.couleurEvenementHaut} defaut={v.couleurHaut || HAUT_DEFAUT_FOND} indication="Espaces" onChange={maj("couleurEvenementHaut")} />
                      </div>
                    </Ligne>
                    <Ligne titre="Pied de page">
                      <div className={PAIRE}>
                        <Couleur
                          zone="Pied de page"
                          libelle={v.couleurEvenementPied ? "Gauche" : "Fond"}
                          nom="couleurEvenementPied"
                          valeur={v.couleurEvenementPied}
                          defaut={v.couleurLaterale || LATERALE_DEFAUT_HAUT}
                          indication="Espaces"
                          onChange={(x) => setV((o) => ({ ...o, couleurEvenementPied: x, couleurEvenementPied2: x ? o.couleurEvenementPied2 : "" }))}
                        />
                        {v.couleurEvenementPied ? (
                          <Couleur zone="Pied de page" libelle="Droite" nom="couleurEvenementPied2" valeur={v.couleurEvenementPied2} defaut={v.couleurEvenementPied} indication="Comme à gauche" onChange={maj("couleurEvenementPied2")} />
                        ) : null}
                      </div>
                    </Ligne>
                  </>
                ) : null}
                <Ligne titre="Taille du logo">
                  <TailleLogo valeur={tailles.evenements} bornes={LOGO_EVENEMENTS} onChange={(t) => setTailles((x) => ({ ...x, evenements: t }))} />
                </Ligne>
                <Ligne titre="Image de fond">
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
                </Ligne>
                <Ligne titre="Nom">
                  <label className={`${COCHE} min-h-9`}>
                    <input type="checkbox" checked={nomLogo} onChange={(e) => setNomLogo(e.target.checked)} className="size-4 accent-[var(--accent)]" />
                    Nom de la Chambre à côté du logo
                  </label>
                </Ligne>
              </div>
              <div className="rounded-[var(--radius-m)] border border-line overflow-hidden flex flex-col h-full min-h-[208px] bg-white">
                <Zone avant={deplier} nom="couleurEvenementHaut" libelle="barre du haut des pages publiques" clair={!evenement.hautSombre} className="min-h-11 py-2 shrink-0 flex items-center gap-2.5 px-3" style={{ background: evenement.fondHaut, color: texteHautEvenement }}>
                  <LogoRogne src={apercuLogo} alt="" cadre={cadreLogo} hauteur={`${Math.round(tailleLogo(tailles.evenements, LOGO_EVENEMENTS) * ECHELLE_EVENEMENTS)}px`} aspectMax={5.5} />
                  {nomLogo && nom ? <span className="min-w-0 truncate text-[11px] font-bold">{nom}</span> : null}
                  <span className="ml-auto shrink-0 text-[10px]" style={{ color: voile(texteHautEvenement, 75) }}>
                    Événements
                  </span>
                  <span className="shrink-0 rounded-[5px] px-2 py-1.5 text-[8.5px] font-bold tracking-[0.06em] uppercase" style={evenement.boutonClair ? { background: BLANC, color: evenement.bouton } : { background: evenement.bouton, color: BLANC }}>
                    Devenir membre
                  </span>
                </Zone>
                <div className={`flex-1 min-h-0 flex ${vueFond ? "items-center bg-cover bg-center p-4" : "items-start"}`} style={vueFond ? { backgroundImage: `linear-gradient(${VOILE_FOND},${VOILE_FOND}),url("${vueFond}")` } : undefined}>
                  <div className={`flex w-full gap-3 items-start px-4 py-3.5 ${vueFond ? "rounded-[var(--radius-s)] bg-white" : ""}`}>
                    <span className="flex flex-col items-center justify-center w-12 h-12 rounded-md border border-line shrink-0">
                      <span className="text-[15px] font-bold leading-none text-[#16202b]">15</span>
                      <span className="text-[8.5px] font-semibold tracking-[0.1em] uppercase" style={{ color: p }}>
                        Janv
                      </span>
                    </span>
                    <span className="flex-1 min-w-0 flex flex-col gap-2">
                      <span className="text-[15px] font-bold text-[#16202b]">Soirée de fin d’année</span>
                      <span className="h-1.5 w-full rounded-full bg-[#eef2f6]" />
                      <span className="h-1.5 w-4/5 rounded-full bg-[#eef2f6]" />
                      <span className="self-start mt-1 rounded-[5px] px-3 py-1.5 text-[9.5px] font-bold tracking-[0.08em] uppercase text-white" style={{ backgroundImage: degradeBouton(p) }}>
                        S’inscrire
                      </span>
                    </span>
                  </div>
                </div>
                <Zone avant={deplier} nom="couleurEvenementPied" libelle="pied de page des pages publiques" clair={!evenement.piedSombre} className="h-11 shrink-0 flex items-center gap-3 px-4" style={{ background: evenement.fondPied, color: textePiedEvenement }}>
                  <span className="h-2.5 w-16 rounded-sm" style={{ background: voile(textePiedEvenement, 70) }} />
                  <span className="ml-auto h-1.5 w-24 rounded-full" style={{ background: voile(textePiedEvenement, 40) }} />
                </Zone>
              </div>
            </div>
          </section>

          {gere ? (
            <div className="flex items-center justify-between gap-x-4 gap-y-2.5 flex-wrap border-t border-line bg-surface-2/70 px-4 sm:px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  setV(VIDES);
                  setDegradeMenu(false);
                  setAPart(false);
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
