"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { ArrowLeft, CalendarDays, Check, LayoutDashboard, Link2, LogIn, RotateCcw, TriangleAlert } from "lucide-react";
import {
  BLANC,
  contraste,
  panneauDesEspaces,
  CONTRASTE_MIN,
  degradeBouton,
  fondsHaut,
  fondsLaterale,
  HAUT_DEFAUT_FOND,
  lisibleSur,
  nuance,
  nuanceLisible,
  PRINCIPALE_DEFAUT,
  texteLisible,
  textesBarres,
} from "@/lib/couleurs";
import { stylePagePublique } from "@/lib/couleurs-evenement";
import { LogoRogne } from "@/components/LogoRogne";
import type { CadreLogo } from "@/lib/cadre-logo";
import { LOGO_EVENEMENTS, logoConnexion, logoMenu, tailleLogo, type BornesLogo } from "@/lib/taille-logo";

type Champ =
  | "couleurPrincipale"
  | "couleurLaterale"
  | "couleurLaterale2"
  | "couleurHaut"
  | "couleurTexteLaterale"
  | "couleurTexteHaut"
  | "couleurConnexion"
  | "couleurFondConnexion"
  | "couleurTexteConnexion"
  | "couleurEvenementHaut"
  | "couleurEvenementPied"
  | "couleurEvenementPied2";
export type ValeursCouleurs = Record<Champ, string>;

const LATERALE_DEFAUT = "linear-gradient(180deg,#a3122a 0%,#5c1220 32%,#2a1f26 50%,#123f2d 70%,#007140 100%)";
const LATERALE_DEFAUT_HAUT = "#a3122a";
const CONNEXION_DEFAUT = "#f1f4f7";
const VIDES: ValeursCouleurs = {
  couleurPrincipale: "",
  couleurLaterale: "",
  couleurLaterale2: "",
  couleurHaut: "",
  couleurTexteLaterale: "",
  couleurTexteHaut: "",
  couleurConnexion: "",
  couleurFondConnexion: "",
  couleurTexteConnexion: "",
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
type Connexion = Pick<ValeursCouleurs, "couleurConnexion" | "couleurFondConnexion" | "couleurTexteConnexion">;
type Evenements = Pick<ValeursCouleurs, "couleurEvenementHaut" | "couleurEvenementPied" | "couleurEvenementPied2">;
type Modele = { nom: string; espaces: Espaces; connexion: Connexion; evenements: Evenements };

const CHAMPS_CONNEXION = ["couleurConnexion", "couleurFondConnexion", "couleurTexteConnexion"] as const;
const CHAMPS_EVENEMENTS = ["couleurEvenementHaut", "couleurEvenementPied", "couleurEvenementPied2"] as const;
const PIED2_DEFAUT = "#007140";

const espacesDe = (t: Theme): Espaces => ({ couleurPrincipale: t.principale, couleurLaterale: t.laterale, couleurLaterale2: t.laterale2, couleurHaut: t.haut });

/** Un modèle, décliné pour la page d'adhésion (panneau aux couleurs du menu) et les pages des événements (barre du haut, pied de page) */
function modele(t: Theme): Modele {
  return {
    nom: t.nom,
    espaces: espacesDe(t),
    connexion: { couleurConnexion: panneauDesEspaces(t) ?? CONNEXION_DEFAUT, couleurFondConnexion: "", couleurTexteConnexion: "" },
    evenements: {
      couleurEvenementHaut: t.haut || HAUT_DEFAUT_FOND,
      couleurEvenementPied: t.laterale || LATERALE_DEFAUT_HAUT,
      couleurEvenementPied2: t.laterale ? t.laterale2 : PIED2_DEFAUT,
    },
  };
}

/** Clair : seuls le menu (ou la barre du haut des événements, ou le panneau d'adhésion) sont clairs ; le reste suit le logo */
function modeleClair(base: Theme): Modele {
  return {
    nom: "Clair",
    espaces: espacesDe({ ...base, laterale: BLANC, laterale2: "" }),
    connexion: { couleurConnexion: nuance(base.principale || PRINCIPALE_DEFAUT, 0.92), couleurFondConnexion: "", couleurTexteConnexion: "" },
    evenements: {
      couleurEvenementHaut: BLANC,
      couleurEvenementPied: base.laterale || LATERALE_DEFAUT_HAUT,
      couleurEvenementPied2: base.laterale ? base.laterale2 : PIED2_DEFAUT,
    },
  };
}

type Onglet = "espaces" | "connexion" | "evenements";
const ONGLETS: { id: Onglet; libelle: string; icone: ReactNode }[] = [
  { id: "espaces", libelle: "Espaces", icone: <LayoutDashboard size={15} aria-hidden /> },
  { id: "connexion", libelle: "Connexion & adhésion", icone: <LogIn size={15} aria-hidden /> },
  { id: "evenements", libelle: "Pages des événements", icone: <CalendarDays size={15} aria-hidden /> },
];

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

function Couleur({
  libelle,
  nom,
  valeur,
  defaut,
  indication = "Par défaut",
  onChange,
  alerte,
}: {
  libelle: string;
  nom: Champ;
  valeur: string;
  /** Couleur appliquée quand le champ est vide */
  defaut: string;
  /** Ce que signifie un champ vide : « Par défaut », « Automatique », « Comme les espaces »… */
  indication?: string;
  onChange: (v: string) => void;
  alerte?: Alerte;
}) {
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const affichee = valeur || defaut;

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12.3px] font-semibold text-muted">{libelle}</span>
      <div className="flex items-center gap-2.5 flex-wrap">
        <label className="relative size-10 shrink-0 rounded-[var(--radius-s)] border border-line cursor-pointer overflow-hidden shadow-[inset_0_0_0_1px_rgba(15,29,44,0.06)]" style={{ backgroundColor: affichee }}>
          <span className="sr-only">Choisir : {libelle}</span>
          <input id={idCouleur(nom)} type="color" value={affichee} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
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
          placeholder={`${indication} · ${defaut.toUpperCase()}`}
          aria-label={`Code couleur : ${libelle}`}
          spellCheck={false}
          autoComplete="off"
          maxLength={7}
          className="w-[244px] max-w-full min-w-0 rounded-[var(--radius-s)] border border-line-champ bg-surface px-3 py-2 text-[13.5px] tabular-nums uppercase text-ink placeholder:normal-case placeholder:text-faint outline-none focus:border-accent"
        />
        {valeur ? (
          <button type="button" onClick={() => onChange("")} title={`Revenir à : ${indication.toLowerCase()}`} className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-muted hover:text-ink cursor-pointer bg-transparent border-0 p-0">
            <RotateCcw size={13} aria-hidden /> {indication}
          </button>
        ) : null}
        <input type="hidden" name={nom} value={valeur} />
      </div>
      {alerte ? (
        <span className="flex items-center gap-1.5 flex-wrap text-[12px] text-warn">
          <TriangleAlert size={13} aria-hidden /> {alerte.texte}
          {alerte.correction ? (
            <button type="button" onClick={() => onChange(alerte.correction!)} className="inline-flex items-center gap-1.5 font-semibold text-ink underline bg-transparent border-0 p-0 cursor-pointer">
              <span className="size-3 rounded-sm border border-line" style={{ backgroundColor: alerte.correction }} aria-hidden /> Utiliser {alerte.correction.toUpperCase()}
            </button>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}

function Groupe({ titre, children }: { titre: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="min-w-0 rounded-[var(--radius-m)] border border-line bg-surface p-4 flex flex-col gap-4">
      <span id={id} className="text-[13.5px] font-semibold text-ink">
        {titre}
      </span>
      {children}
    </div>
  );
}

/** Hauteur du logo (px) ; null : taille par défaut */
type Tailles = { connexion: number | null; evenements: number | null; menu: number | null };
const SANS_TAILLES: Tailles = { connexion: null, evenements: null, menu: null };
/** L’aperçu est à peu près à demi-échelle des vraies pages */
const ECHELLE_CONNEXION = 0.4;
const ECHELLE_EVENEMENTS = 0.6;
const ECHELLE_MENU = 0.5;

/** Le bord en biais du panneau de gauche de la page de connexion, de la couleur du formulaire */
function Biseau({ couleur }: { couleur: string }) {
  return <span aria-hidden className="absolute inset-y-0 right-0 w-5" style={{ background: couleur, clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }} />;
}

/** Un champ du formulaire, en miniature */
function ChampApercu({ texte }: { texte: string }) {
  return <span className="h-5 min-w-0 rounded-[4px] border border-[#dfe5ec] bg-white px-1.5 text-[8.5px] text-[#8a96a3] flex items-center truncate">{texte}</span>;
}

function TailleLogo({ nom, valeur, bornes, onChange }: { nom: string; valeur: number | null; bornes: BornesLogo; onChange: (v: number | null) => void }) {
  const id = useId();
  const affichee = valeur ?? bornes.defaut;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[12.3px] font-semibold text-muted">
        Taille du logo
      </label>
      <div className="flex items-center gap-2.5 flex-wrap">
        <input
          id={id}
          type="range"
          min={bornes.min}
          max={bornes.max}
          step={2}
          value={affichee}
          onChange={(e) => {
            const n = Number(e.target.value);
            onChange(n === bornes.defaut ? null : n);
          }}
          aria-valuetext={`${affichee} pixels`}
          className="w-[244px] max-w-full cursor-pointer accent-[var(--accent)]"
        />
        <span className="w-[52px] text-[13px] font-semibold tabular-nums text-ink">{affichee} px</span>
        {valeur !== null ? (
          <button type="button" onClick={() => onChange(null)} title="Revenir à : par défaut" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-muted hover:text-ink cursor-pointer bg-transparent border-0 p-0">
            <RotateCcw size={13} aria-hidden /> Par défaut
          </button>
        ) : null}
      </div>
      <input type="hidden" name={nom} value={valeur ?? ""} />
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
  apercuLogo,
  cadreLogo,
  couverture,
}: {
  initiales: ValeursCouleurs;
  logo?: string | null;
  tailles: Tailles;
  /** Le logo affiché sur les pages (celui de la Chambre, ou celui par défaut) */
  apercuLogo: string;
  cadreLogo: CadreLogo | null;
  /** Photo de couverture de la page de connexion : le logo passe alors au-dessus du formulaire */
  couverture: string | null;
}) {
  const [v, setV] = useState<ValeursCouleurs>(initiales);
  const [tailles, setTailles] = useState<Tailles>(taillesInitiales);
  const [degradeMenu, setDegradeMenu] = useState(Boolean(initiales.couleurLaterale2));
  const [duLogo, setDuLogo] = useState<Theme | null>(null);
  const [onglet, setOnglet] = useState<Onglet>("espaces");
  const boutonsOnglets = useRef<(HTMLButtonElement | null)[]>([]);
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
  const partie = (m: Modele) => (onglet === "espaces" ? m.espaces : onglet === "connexion" ? m.connexion : m.evenements);
  const appliquer = (m: Modele) => {
    if (onglet === "espaces") {
      // Les parties qui suivent les espaces (champs vides) suivent ; celles choisies à la main ne bougent pas
      setV((o) => ({ ...o, ...m.espaces, couleurTexteLaterale: "", couleurTexteHaut: "" }));
      setDegradeMenu(Boolean(m.espaces.couleurLaterale2));
    } else setV((o) => ({ ...o, ...partie(m) }));
  };
  const champsSuivants = onglet === "connexion" ? CHAMPS_CONNEXION : CHAMPS_EVENEMENTS;
  const suitLesEspaces = onglet !== "espaces" && champsSuivants.every((k) => !v[k]);
  const suivre = () => setV((o) => ({ ...o, ...Object.fromEntries(champsSuivants.map((k) => [k, ""])) }));
  const modeleActif = (m: Modele) => !suitLesEspaces && Object.entries(partie(m)).every(([k, x]) => v[k as Champ] === x);
  const modifie = (Object.keys(v) as Champ[]).some((k) => v[k] !== initiales[k]) || (Object.keys(tailles) as (keyof Tailles)[]).some((k) => tailles[k] !== taillesInitiales[k]);
  const bornesConnexion = logoConnexion(Boolean(couverture));
  const bornesMenu = logoMenu(Boolean(logo));

  const surTouche = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const pas = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!pas) return;
    e.preventDefault();
    const j = (i + pas + ONGLETS.length) % ONGLETS.length;
    setOnglet(ONGLETS[j].id);
    boutonsOnglets.current[j]?.focus();
  };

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

  // Connexion & adhésion
  const panneauSuivi = panneauDesEspaces({ laterale: v.couleurLaterale, haut: v.couleurHaut }) ?? CONNEXION_DEFAUT;
  const connexion = v.couleurConnexion || panneauSuivi;
  const texteConnexion = texteLisible(connexion);
  const fond = v.couleurFondConnexion || BLANC;
  const texteFormulaire = v.couleurTexteConnexion || texteLisible(fond);

  // Pages des événements
  const pageEspaces = { haut: v.couleurHaut || null, pied: v.couleurLaterale || null, pied2: lateraleBas || null, principale: v.couleurPrincipale || null };
  const evenement = stylePagePublique(
    { haut: v.couleurEvenementHaut || null, pied: v.couleurEvenementPied || null, pied2: v.couleurEvenementPied2 || null },
    pageEspaces,
  );
  const texteHautEvenement = evenement.hautSombre ? BLANC : "#16202b";
  const textePiedEvenement = evenement.piedSombre ? BLANC : "#16202b";

  const miniature = (m: Modele | null) => {
    if (onglet === "espaces" && m) {
      const e = m.espaces;
      const tp = e.couleurPrincipale || PRINCIPALE_DEFAUT;
      const tl = e.couleurLaterale ? degrade(e.couleurLaterale, e.couleurLaterale2 || e.couleurLaterale) : LATERALE_DEFAUT;
      const tt = textesBarres({ principale: e.couleurPrincipale, laterale: e.couleurLaterale, laterale2: e.couleurLaterale2, haut: e.couleurHaut });
      return (
        <span className="flex h-12 overflow-hidden rounded-[6px] border border-line/70" aria-hidden>
          <span className="w-[38%] flex flex-col gap-1 px-1.5 pt-2.5 shadow-[inset_-1px_0_0_rgba(15,29,44,0.08)]" style={{ background: tl }}>
            <span className="h-1 w-full rounded-full" style={{ background: tp }} />
            <span className="h-1 w-3/4 rounded-full" style={{ background: voile(tt.laterale, 70) }} />
            <span className="h-1 w-2/3 rounded-full" style={{ background: voile(tt.laterale, 70) }} />
          </span>
          <span className="flex-1 flex flex-col">
            <span className="h-3 flex items-center px-1 shadow-[inset_0_-1px_0_rgba(15,29,44,0.08)]" style={{ background: e.couleurHaut || HAUT_DEFAUT_FOND }}>
              <span className="h-1 w-5 rounded-full" style={{ background: voile(tt.haut, 60) }} />
            </span>
            <span className="flex-1 bg-white flex items-center px-1.5">
              <span className="h-2.5 w-7 rounded-sm" style={{ background: tp }} />
            </span>
          </span>
        </span>
      );
    }
    if (onglet === "connexion") {
      const panneau = m?.connexion.couleurConnexion || panneauSuivi;
      const f = m?.connexion.couleurFondConnexion || BLANC;
      return (
        <span className="flex h-12 overflow-hidden rounded-[6px] border border-line/70" aria-hidden>
          <span className="w-[40%] shadow-[inset_-1px_0_0_rgba(15,29,44,0.08)]" style={{ background: panneau }} />
          <span className="flex-1 flex flex-col justify-center gap-1 px-1.5" style={{ background: f }}>
            <span className="h-1 w-3/4 rounded-full" style={{ background: voile(texteLisible(f), 55) }} />
            <span className="h-2 w-full rounded-sm border border-[#dfe5ec] bg-white" />
            <span className="h-2 w-6 rounded-sm" style={{ background: p }} />
          </span>
        </span>
      );
    }
    const se = stylePagePublique(
      m ? { haut: m.evenements.couleurEvenementHaut || null, pied: m.evenements.couleurEvenementPied || null, pied2: m.evenements.couleurEvenementPied2 || null } : null,
      pageEspaces,
    );
    return (
      <span className="flex h-12 flex-col overflow-hidden rounded-[6px] border border-line/70" aria-hidden>
        <span className="h-3 shrink-0 flex items-center justify-end px-1 shadow-[inset_0_-1px_0_rgba(15,29,44,0.08)]" style={{ background: se.fondHaut }}>
          <span className="h-1.5 w-4 rounded-sm" style={{ background: se.boutonClair ? BLANC : se.bouton }} />
        </span>
        <span className="flex-1 bg-white flex items-center px-1.5">
          <span className="h-1.5 w-10 rounded-full bg-[#e3e9ef]" />
        </span>
        <span className="h-3.5 shrink-0" style={{ background: se.fondPied }} />
      </span>
    );
  };

  const alerteBlanc = (x: string, quoi: string): Alerte => (x && contraste(x, BLANC) < CONTRASTE_MIN ? { texte: `Le texte blanc ${quoi} sera peu lisible.`, correction: nuanceLisible(x) } : null);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-5">
        <div role="tablist" aria-label="Parties du thème" className="flex flex-wrap gap-1 self-start rounded-[var(--radius-m)] bg-surface-2 p-1 border border-line">
          {ONGLETS.map((o, i) => {
            const actif = onglet === o.id;
            return (
              <button
                key={o.id}
                ref={(el) => {
                  boutonsOnglets.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`onglet-theme-${o.id}`}
                aria-selected={actif}
                aria-controls={`panneau-theme-${o.id}`}
                tabIndex={actif ? 0 : -1}
                onClick={() => setOnglet(o.id)}
                onKeyDown={(e) => surTouche(e, i)}
                className={`inline-flex items-center gap-2 rounded-[var(--radius-s)] px-3.5 py-2 text-[13px] font-semibold border-0 cursor-pointer transition-colors ${actif ? "bg-surface text-ink shadow-[0_1px_3px_rgba(15,29,44,0.12)]" : "bg-transparent text-muted hover:text-ink"}`}
              >
                <span className={actif ? "text-accent" : ""}>{o.icone}</span>
                {o.libelle}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="text-[13px] font-semibold text-ink">Modèles</span>
          <div className="grid gap-2.5 grid-cols-[repeat(auto-fill,minmax(118px,1fr))]">
            {onglet !== "espaces" ? (
              <button
                type="button"
                onClick={suivre}
                aria-pressed={suitLesEspaces}
                title="Suit l’onglet Espaces"
                className={`flex flex-col gap-1.5 rounded-[var(--radius-s)] border bg-surface p-1.5 text-left cursor-pointer transition-[border-color,box-shadow] ${suitLesEspaces ? "border-accent ring-2 ring-accent/25" : "border-line hover:border-faint"}`}
              >
                {miniature(null)}
                <span className="flex items-center gap-1 text-[12px] font-semibold text-ink truncate">
                  {suitLesEspaces ? <Check size={12} className="shrink-0 text-accent" aria-hidden /> : <Link2 size={12} className="shrink-0 text-muted" aria-hidden />}
                  Espaces
                </span>
              </button>
            ) : null}
            {modeles.map((m) => {
              const actif = modeleActif(m);
              return (
                <button
                  key={m.nom}
                  type="button"
                  onClick={() => appliquer(m)}
                  aria-pressed={actif}
                  className={`flex flex-col gap-1.5 rounded-[var(--radius-s)] border bg-surface p-1.5 text-left cursor-pointer transition-[border-color,box-shadow] ${actif ? "border-accent ring-2 ring-accent/25" : "border-line hover:border-faint"}`}
                >
                  {miniature(m)}
                  <span className="flex items-center gap-1 text-[12px] font-semibold text-ink truncate">
                    {actif ? <Check size={12} className="shrink-0 text-accent" aria-hidden /> : null}
                    {m.nom}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-start">
          <div className="flex flex-col gap-4 min-w-0">
            <div role="tabpanel" id="panneau-theme-espaces" aria-labelledby="onglet-theme-espaces" hidden={onglet !== "espaces"} className="flex flex-col gap-4">
              <Groupe titre="Boutons et liens">
                <Couleur libelle="Couleur principale" nom="couleurPrincipale" valeur={v.couleurPrincipale} defaut={PRINCIPALE_DEFAUT} onChange={maj("couleurPrincipale")} alerte={alerteBlanc(v.couleurPrincipale, "des boutons")} />
              </Groupe>
              <Groupe titre="Barre latérale">
                <Couleur libelle={degradeMenu && v.couleurLaterale ? "Fond, en haut" : "Fond"} nom="couleurLaterale" valeur={v.couleurLaterale} defaut={LATERALE_DEFAUT_HAUT} onChange={maj("couleurLaterale")} />
                {v.couleurLaterale ? (
                  <label className="flex items-center gap-2.5 text-[13.5px] text-ink cursor-pointer w-fit -mt-1.5">
                    <input
                      type="checkbox"
                      checked={degradeMenu}
                      onChange={(e) => {
                        setDegradeMenu(e.target.checked);
                        if (!e.target.checked) maj("couleurLaterale2")("");
                      }}
                      className="size-4 accent-[var(--accent)]"
                    />
                    Dégradé vers une deuxième couleur
                  </label>
                ) : null}
                {v.couleurLaterale && degradeMenu ? (
                  <Couleur libelle="Fond, en bas" nom="couleurLaterale2" valeur={v.couleurLaterale2} defaut={v.couleurLaterale} indication="Comme en haut" onChange={maj("couleurLaterale2")} />
                ) : (
                  <input type="hidden" name="couleurLaterale2" value="" />
                )}
                <Couleur
                  libelle="Texte du menu"
                  nom="couleurTexteLaterale"
                  valeur={v.couleurTexteLaterale}
                  defaut={auto.laterale}
                  indication="Automatique"
                  onChange={maj("couleurTexteLaterale")}
                  alerte={alerteTexte(v.couleurTexteLaterale, fondsMenu, "Le texte sera peu lisible sur cette barre.")}
                />
                <TailleLogo nom="tailleLogoMenu" valeur={tailles.menu} bornes={bornesMenu} onChange={(t) => setTailles((x) => ({ ...x, menu: t }))} />
              </Groupe>
              <Groupe titre="Barre du haut">
                <Couleur libelle="Fond" nom="couleurHaut" valeur={v.couleurHaut} defaut={HAUT_DEFAUT_FOND} onChange={maj("couleurHaut")} />
                <Couleur
                  libelle="Texte et icônes"
                  nom="couleurTexteHaut"
                  valeur={v.couleurTexteHaut}
                  defaut={auto.haut}
                  indication="Automatique"
                  onChange={maj("couleurTexteHaut")}
                  alerte={alerteTexte(v.couleurTexteHaut, fondsHaut(v.couleurHaut), "Le texte sera peu lisible sur cette barre.")}
                />
              </Groupe>
            </div>

            <div role="tabpanel" id="panneau-theme-connexion" aria-labelledby="onglet-theme-connexion" hidden={onglet !== "connexion"} className="flex flex-col gap-4">
              <Groupe titre="Logo">
                <TailleLogo nom="tailleLogoConnexion" valeur={tailles.connexion} bornes={bornesConnexion} onChange={(t) => setTailles((x) => ({ ...x, connexion: t }))} />
              </Groupe>
              <Groupe titre="Panneau de gauche (sans couverture)">
                <Couleur libelle="Fond" nom="couleurConnexion" valeur={v.couleurConnexion} defaut={panneauSuivi} indication="Comme les espaces" onChange={maj("couleurConnexion")} />
              </Groupe>
              <Groupe titre="Formulaire">
                <Couleur libelle="Fond" nom="couleurFondConnexion" valeur={v.couleurFondConnexion} defaut={BLANC} onChange={maj("couleurFondConnexion")} />
                <Couleur
                  libelle="Texte"
                  nom="couleurTexteConnexion"
                  valeur={v.couleurTexteConnexion}
                  defaut={texteLisible(fond)}
                  indication="Automatique"
                  onChange={maj("couleurTexteConnexion")}
                  alerte={alerteTexte(v.couleurTexteConnexion, [fond], "Le texte sera peu lisible sur ce fond.")}
                />
              </Groupe>
            </div>

            <div role="tabpanel" id="panneau-theme-evenements" aria-labelledby="onglet-theme-evenements" hidden={onglet !== "evenements"} className="flex flex-col gap-4">
              <Groupe titre="Barre du haut">
                <Couleur libelle="Fond" nom="couleurEvenementHaut" valeur={v.couleurEvenementHaut} defaut={v.couleurHaut || HAUT_DEFAUT_FOND} indication="Comme les espaces" onChange={maj("couleurEvenementHaut")} />
                <TailleLogo nom="tailleLogoEvenements" valeur={tailles.evenements} bornes={LOGO_EVENEMENTS} onChange={(t) => setTailles((x) => ({ ...x, evenements: t }))} />
              </Groupe>
              <Groupe titre="Pied de page">
                <Couleur
                  libelle={v.couleurEvenementPied ? "Fond, à gauche" : "Fond"}
                  nom="couleurEvenementPied"
                  valeur={v.couleurEvenementPied}
                  defaut={v.couleurLaterale || LATERALE_DEFAUT_HAUT}
                  indication="Comme les espaces"
                  onChange={(x) => setV((o) => ({ ...o, couleurEvenementPied: x, couleurEvenementPied2: x ? o.couleurEvenementPied2 : "" }))}
                />
                {v.couleurEvenementPied ? (
                  <Couleur libelle="Fond, à droite" nom="couleurEvenementPied2" valeur={v.couleurEvenementPied2} defaut={v.couleurEvenementPied} indication="Comme à gauche" onChange={maj("couleurEvenementPied2")} />
                ) : (
                  <input type="hidden" name="couleurEvenementPied2" value="" />
                )}
              </Groupe>
            </div>

            <button
              type="button"
              onClick={() => {
                setV(VIDES);
                setDegradeMenu(false);
                setTailles(SANS_TAILLES);
              }}
              className="self-start inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-muted hover:text-ink cursor-pointer bg-transparent border-0 p-0"
            >
              <RotateCcw size={13} aria-hidden /> Tout remettre par défaut
            </button>
          </div>

          <div className="flex flex-col gap-3 lg:sticky lg:top-24 min-w-0">
            <span className="flex items-center justify-between gap-3 text-[12.3px] font-semibold text-muted">
              <span>Aperçu · cliquez sur une zone pour la changer</span>
              {modifie ? <span className="rounded-full bg-warn-soft px-2 py-0.5 text-[11.5px] font-semibold text-warn">Non enregistré</span> : null}
            </span>

            {onglet === "espaces" ? (
              <div className="rounded-[var(--radius-m)] border border-line overflow-hidden flex h-[300px] bg-white shadow-[var(--shadow)]">
                <Zone
                  nom="couleurLaterale"
                  libelle="barre latérale"
                  clair={menuClair}
                  className={`w-[34%] p-3 flex flex-col gap-1.5 ${menuClair ? "shadow-[inset_-1px_0_0_rgba(15,29,44,0.1)]" : ""}`}
                  style={{ background: laterale, color: textes.laterale }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logo || "/marque/logo-blanc.png"}
                    alt=""
                    className="block mx-auto shrink-0 w-auto max-w-full object-contain"
                    style={{ height: Math.round(tailleLogo(tailles.menu, bornesMenu) * ECHELLE_MENU) }}
                  />
                  <span className="mt-3 mb-0.5 text-[9px] font-semibold tracking-[0.14em] uppercase" style={{ color: voile(textes.laterale, 50) }}>
                    Membres
                  </span>
                  <span className="h-7 rounded-md flex items-center px-2 text-[11px] font-semibold text-white shrink-0" style={{ background: p }}>
                    Membres
                  </span>
                  <span className="h-7 rounded-md flex items-center px-2 text-[11px] shrink-0" style={{ color: voile(textes.laterale, 78) }}>
                    Événements
                  </span>
                  <span className="h-7 rounded-md flex items-center px-2 text-[11px] shrink-0" style={{ color: voile(textes.laterale, 78) }}>
                    Newsletter
                  </span>
                  <span className="mt-auto flex items-center gap-2 pt-2.5 border-t" style={{ borderColor: voile(textes.laterale, 18) }}>
                    <span className="size-6 rounded-full shrink-0" style={{ background: voile(textes.laterale, 22) }} />
                    <span className="text-[10.5px] font-semibold truncate">Votre nom</span>
                  </span>
                </Zone>
                <div className="flex-1 min-w-0 flex flex-col">
                  <Zone
                    nom="couleurHaut"
                    libelle="barre du haut"
                    clair={hautClair}
                    className="h-11 flex items-center gap-2 px-3 border-b"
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
            ) : null}

            {onglet === "connexion" ? (
              <div className="rounded-[var(--radius-m)] border border-line overflow-hidden flex h-[300px] shadow-[var(--shadow)]">
                {couverture ? (
                  <div aria-hidden className="relative w-[52%] shrink-0 overflow-hidden bg-[#0f1d2c]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={couverture} alt="" className="absolute inset-0 size-full object-cover" />
                    <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,29,44,0.12)_0%,rgba(15,29,44,0.4)_50%,rgba(15,29,44,0.9)_100%)]" />
                    <span className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-4 pr-9">
                      <span className="h-2.5 w-[70%] rounded-full bg-white/90" />
                      <span className="h-2.5 w-[55%] rounded-full bg-white/90" />
                      <span className="mt-1 h-1.5 w-[85%] rounded-full bg-white/45" />
                      <span className="mt-2 flex flex-col gap-1 border-t border-white/20 pt-2">
                        <span className="h-1 w-16 rounded-full bg-white/55" />
                        <span className="h-1 w-24 rounded-full bg-white/35" />
                      </span>
                    </span>
                    <Biseau couleur={fond} />
                  </div>
                ) : (
                  <Zone nom="couleurConnexion" libelle="panneau de gauche" clair={texteConnexion !== BLANC} className="relative w-[52%] shrink-0 flex flex-col p-4 pr-9" style={{ background: connexion, color: texteConnexion }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={apercuLogo}
                      alt=""
                      className="block shrink-0 w-auto max-w-full object-contain object-left"
                      style={{ height: Math.round(tailleLogo(tailles.connexion, bornesConnexion) * ECHELLE_CONNEXION) }}
                    />
                    <span className="flex-1 flex flex-col items-center justify-center gap-1.5">
                      <span className="h-14 w-[70%] rounded-lg" style={{ background: voile(texteConnexion, 10) }} />
                      <span className="mt-1.5 h-2.5 w-[60%] rounded-full" style={{ background: voile(texteConnexion, 60) }} />
                      <span className="h-1.5 w-[75%] rounded-full" style={{ background: voile(texteConnexion, 30) }} />
                    </span>
                    <span className="h-1 w-20 rounded-full" style={{ background: voile(texteConnexion, 25) }} />
                    <Biseau couleur={fond} />
                  </Zone>
                )}
                <Zone nom="couleurFondConnexion" libelle="fond du formulaire" clair={texteFormulaire !== BLANC} className="flex-1 min-w-0 flex flex-col px-4 py-3" style={{ background: fond, color: texteFormulaire }}>
                  <span className="self-end inline-flex items-center gap-1 rounded-full border border-[#dfe5ec] bg-white px-2 py-0.5 text-[8.5px] font-medium text-[#16202b]">
                    <ArrowLeft size={9} aria-hidden /> Retour au site
                  </span>
                  <span className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
                    {couverture ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={apercuLogo}
                        alt=""
                        className="block mx-auto mb-1 shrink-0 w-auto max-w-full object-contain"
                        style={{ height: Math.round(tailleLogo(tailles.connexion, bornesConnexion) * ECHELLE_CONNEXION) }}
                      />
                    ) : null}
                    <span className="flex gap-0.5 rounded-full bg-[#eef1f5] p-0.5 text-[8.5px] font-semibold">
                      <span className="flex-1 py-0.5 text-center text-[#5b6b7a]">Connexion</span>
                      <span className="flex-1 rounded-full bg-white py-0.5 text-center text-[#16202b] shadow-[0_1px_2px_rgba(15,29,44,0.12)]">Inscription</span>
                    </span>
                    <span className="mt-1 text-[7.5px] font-semibold tracking-[0.14em] uppercase" style={{ color: p }}>
                      Demande d’adhésion
                    </span>
                    <span className="text-[14px] font-bold leading-tight">Rejoindre la Chambre</span>
                    <span className="text-[9px] opacity-75">Une phrase sous le titre</span>
                    <span className="grid grid-cols-2 gap-1">
                      <ChampApercu texte="Votre nom" />
                      <ChampApercu texte="Prénom" />
                    </span>
                    <ChampApercu texte="vous@entreprise.com" />
                    <span className="mt-0.5 h-5 rounded-[4px] flex items-center justify-center text-[8.5px] font-bold tracking-[0.06em] uppercase text-white" style={{ backgroundImage: degradeBouton(p) }}>
                      Envoyer ma demande
                    </span>
                  </span>
                </Zone>
              </div>
            ) : null}

            {onglet === "evenements" ? (
              <div className="rounded-[var(--radius-m)] border border-line overflow-hidden flex flex-col h-[300px] bg-white shadow-[var(--shadow)]">
                <Zone nom="couleurEvenementHaut" libelle="barre du haut des pages d’événements" clair={!evenement.hautSombre} className="min-h-12 py-2 shrink-0 flex items-center gap-3 px-4" style={{ background: evenement.fondHaut, color: texteHautEvenement }}>
                  <LogoRogne src={apercuLogo} alt="" cadre={cadreLogo} hauteur={`${Math.round(tailleLogo(tailles.evenements, LOGO_EVENEMENTS) * ECHELLE_EVENEMENTS)}px`} aspectMax={5.5} />
                  <span className="ml-auto text-[10px]" style={{ color: voile(texteHautEvenement, 75) }}>
                    Événements
                  </span>
                  <span className="rounded-[5px] px-2.5 py-1.5 text-[9.5px] font-bold tracking-[0.08em] uppercase" style={evenement.boutonClair ? { background: BLANC, color: evenement.bouton } : { background: evenement.bouton, color: BLANC }}>
                    Devenir membre
                  </span>
                </Zone>
                <div className="flex-1 min-h-0 px-5 py-4 flex gap-4 items-start">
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
                <Zone nom="couleurEvenementPied" libelle="pied de page des pages d’événements" clair={!evenement.piedSombre} className="h-16 shrink-0 flex items-center gap-3 px-5" style={{ background: evenement.fondPied, color: textePiedEvenement }}>
                  <span className="h-2.5 w-16 rounded-sm" style={{ background: voile(textePiedEvenement, 70) }} />
                  <span className="ml-auto h-1.5 w-24 rounded-full" style={{ background: voile(textePiedEvenement, 40) }} />
                </Zone>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
