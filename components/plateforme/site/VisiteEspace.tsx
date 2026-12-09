"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Check, Search } from "lucide-react";
import { Marque } from "@/components/plateforme/site/MarqueSite";

const CARTE = "c3d rounded-[10px] bg-white border border-line";
const PISTE = "rounded bg-[#e6e3dc]";

const ContexteVisite = createContext(false);

const delai = (ms: number) => ({ "--delai": `${ms}ms` }) as CSSProperties;
const formater = (n: number) =>
  String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

function useCompteur(valeur: string) {
  const ref = useRef<HTMLSpanElement>(null);
  const interagi = useContext(ContexteVisite);

  useEffect(() => {
    const el = ref.current;
    const m = /\d[\d\s]*\d|\d/.exec(valeur);
    if (
      !el ||
      !m ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const r = el.getBoundingClientRect();
    const enVue = r.top < window.innerHeight && r.bottom > 0;
    if (enVue && !interagi) return;

    const cible = Number(m[0].replace(/\s/g, ""));
    const avant = valeur.slice(0, m.index);
    const apres = valeur.slice(m.index + m[0].length);
    const ecrire = (n: number) => {
      el.textContent = avant + formater(n) + apres;
    };
    let image = 0;
    const compter = () => {
      const debut = performance.now();
      const pas = (t: number) => {
        const p = Math.min(1, (t - debut) / 900);
        ecrire(cible * (1 - Math.pow(1 - p, 3)));
        if (p < 1) image = requestAnimationFrame(pas);
      };
      image = requestAnimationFrame(pas);
    };

    ecrire(0);
    if (enVue || !("IntersectionObserver" in window)) {
      compter();
      return () => cancelAnimationFrame(image);
    }
    const obs = new IntersectionObserver(
      (entrees) => {
        if (!entrees.some((e) => e.isIntersecting)) return;
        compter();
        obs.disconnect();
      },
      { threshold: 0.2 },
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(image);
    };
  }, [valeur, interagi]);

  return ref;
}

function Tuile({
  libelle,
  valeur,
  detail,
}: {
  libelle: string;
  valeur: string;
  detail?: string;
}) {
  const chiffre = useCompteur(valeur);
  return (
    <div className={`${CARTE} p-3 sm:p-4 min-w-0`}>
      <span className="block text-[12px] text-muted truncate">{libelle}</span>
      <span
        ref={chiffre}
        className="tabular-nums block mt-1 text-[18px] sm:text-[22px] font-medium text-ink truncate"
      >
        {valeur}
      </span>
      {detail ? (
        <span className="block mt-1 text-[11px] text-muted truncate">
          {detail}
        </span>
      ) : null}
    </div>
  );
}

function Statut({
  ton,
  children,
}: {
  ton: "ok" | "attente" | "retard";
  children: ReactNode;
}) {
  const t = {
    ok: "bg-success-soft text-success-strong",
    attente: "bg-surface-2 text-muted",
    retard: "bg-accent-soft text-accent-strong",
  }[ton];
  return (
    <span
      className={`inline-flex rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${t}`}
    >
      {children}
    </span>
  );
}

const Initiales = ({ nom }: { nom: string }) => (
  <span className="grid place-items-center size-8 rounded-[8px] bg-marque-nuit text-[11px] font-medium text-white shrink-0">
    {nom
      .split(" ")
      .map((m) => m[0])
      .join("")
      .slice(0, 2)}
  </span>
);

const MOIS = ["juin", "juil.", "août", "sept.", "oct.", "nov."];

function EcranTableau() {
  const barres = [42, 58, 51, 73, 66, 88];
  return (
    <>
      <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-2 sm:gap-3">
        <Tuile libelle="Membres à jour" valeur="128" detail="+6 vs octobre" />
        <Tuile
          libelle="Encaissé ce mois"
          valeur="18 400 $"
          detail="+2 150 $ vs octobre"
        />
        <Tuile libelle="Événements à venir" valeur="4" detail="166 inscrits" />
        <Tuile libelle="Demandes d’adhésion" valeur="3" detail="à examiner" />
      </div>
      <div className="mt-3 grid gap-3 @2xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className={`${CARTE} p-4`}>
          <span className="block text-[12px] font-medium text-ink">
            Encaissements, six mois
          </span>
          <div className="mt-4 h-[96px] flex items-end gap-2 sm:gap-4">
            {barres.map((h, i) => (
              <span
                key={i}
                className={`pousse-y flex-1 rounded-t-[4px] ${i === barres.length - 1 ? "bg-success" : "bg-[#e6e3dc]"}`}
                style={{ height: `${h}%`, ...delai(i * 60) }}
              />
            ))}
          </div>
          <div className="mt-2 flex gap-2 sm:gap-4">
            {MOIS.map((m) => (
              <span
                key={m}
                className="tabular-nums flex-1 text-center text-[11px] text-muted"
              >
                {m}
              </span>
            ))}
          </div>
        </div>
        <div className={`${CARTE} p-4 hidden @2xl:block`}>
          <span className="block text-[12px] font-medium text-ink mb-3">
            Prochains événements
          </span>
          {[
            ["Petit-déjeuner d’affaires", 78],
            ["Atelier export", 46],
            ["Soirée du réseau", 61],
          ].map(([nom, taux], i) => (
            <div key={nom} className="mb-3 last:mb-0">
              <div className="flex justify-between gap-2 text-[11px] text-muted mb-1">
                <span className="truncate">{nom}</span>
                <span className="tabular-nums">{taux} %</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#eeebe5]">
                <div
                  className="pousse-x h-full rounded-full bg-marque-nuit"
                  style={{ width: `${taux}%`, ...delai(200 + i * 90) }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

const MEMBRES: [string, string, "ok" | "attente" | "retard", string][] = [
  ["Boréal Conseil", "PME", "ok", "À jour"],
  ["Maison Ravel", "Entreprise", "ok", "À jour"],
  ["Lumen Studio", "Jeune entreprise", "attente", "Demande"],
  ["Nord Logistique", "PME", "retard", "En retard"],
  ["Atelier Sève", "Entreprise", "ok", "À jour"],
];

function EcranMembres() {
  return (
    <div className={`${CARTE} overflow-hidden`}>
      <div className="flex items-center gap-2 p-3 border-b border-line">
        <span className="flex-1 flex items-center gap-2 h-8 rounded-[8px] border border-line bg-surface-2 px-2.5 text-[12px] text-faint">
          <Search size={14} strokeWidth={1.5} /> Rechercher
        </span>
        <span className="h-8 px-3 rounded-[8px] grid place-items-center text-[12px] font-medium text-white bg-marque-rouge">
          Ajouter
        </span>
      </div>
      {MEMBRES.map(([nom, formule, ton, statut]) => (
        <div
          key={nom}
          className="flex items-center gap-3 px-3 sm:px-4 h-12 border-b border-line last:border-b-0"
        >
          <Initiales nom={nom} />
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] font-medium text-ink truncate">
              {nom}
            </span>
            <span className="block text-[11px] text-muted truncate">
              {formule}
            </span>
          </span>
          <span className={`hidden sm:block w-24 h-2 ${PISTE}`} />
          <Statut ton={ton}>{statut}</Statut>
        </div>
      ))}
    </div>
  );
}

function EcranEvenements() {
  const evenements = [
    {
      jour: "12",
      mois: "déc.",
      nom: "Petit-déjeuner d’affaires",
      lieu: "Salle du conseil",
      inscrits: 47,
      places: 60,
    },
    {
      jour: "18",
      mois: "déc.",
      nom: "Atelier export",
      lieu: "En ligne",
      inscrits: 23,
      places: 50,
    },
    {
      jour: "9",
      mois: "janv.",
      nom: "Soirée du réseau",
      lieu: "Hôtel de ville",
      inscrits: 92,
      places: 150,
    },
  ];
  return (
    <div className="grid gap-3 @2xl:grid-cols-3">
      {evenements.map((e, i) => (
        <div key={e.nom} className={`${CARTE} p-4 flex @2xl:flex-col gap-3`}>
          <span className="grid place-items-center w-12 h-14 rounded-[8px] bg-marque-nuit text-white shrink-0 leading-none">
            <span className="text-center">
              <span className="tabular-nums block text-[17px] font-medium">
                {e.jour}
              </span>
              <span className="block mt-1 text-[11px] text-white/70">
                {e.mois}
              </span>
            </span>
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] font-medium text-ink truncate">
              {e.nom}
            </span>
            <span className="block text-[11px] text-muted">{e.lieu}</span>
            <span className="block mt-3 h-1.5 rounded-full bg-[#eeebe5]">
              <span
                className="pousse-x block h-full rounded-full bg-marque-nuit"
                style={{
                  width: `${(e.inscrits / e.places) * 100}%`,
                  ...delai(i * 90),
                }}
              />
            </span>
            <span className="tabular-nums block mt-1.5 text-[11px] text-muted">
              {e.inscrits} inscrits sur {e.places}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

function EcranPaiements() {
  const factures: [string, string, string, "ok" | "attente"][] = [
    ["F-118", "Boréal Conseil", "450 $", "ok"],
    ["F-117", "Maison Ravel", "900 $", "ok"],
    ["F-116", "Nord Logistique", "450 $", "attente"],
    ["F-115", "Atelier Sève", "900 $", "ok"],
  ];
  return (
    <>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Tuile libelle="Encaissé" valeur="18 400 $" detail="novembre" />
        <Tuile libelle="En attente" valeur="2 150 $" detail="3 factures" />
        <Tuile
          libelle="Payé par carte"
          valeur="86 %"
          detail="+4 pts vs octobre"
        />
      </div>
      <div className={`${CARTE} mt-3 overflow-hidden`}>
        {factures.map(([n, nom, montant, ton]) => (
          <div
            key={n}
            className="flex items-center gap-3 px-3 sm:px-4 h-11 border-b border-line last:border-b-0 text-[12px] sm:text-[13px]"
          >
            <span className="tabular-nums w-12 text-muted">{n}</span>
            <span className="flex-1 min-w-0 truncate text-ink">{nom}</span>
            <span className="tabular-nums font-medium text-ink">{montant}</span>
            <Statut ton={ton}>
              {ton === "ok" ? "Payée par carte" : "À régler"}
            </Statut>
          </div>
        ))}
      </div>
    </>
  );
}

function EcranMembre() {
  return (
    <div className="grid gap-3 @2xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className={`${CARTE} p-4`}>
        <div
          className="rounded-[12px] p-4 sm:p-5 text-white"
          style={{
            background: "linear-gradient(135deg, #18293b 0%, #0f1d2c 65%)",
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-[11px] text-white/60">
                Carte de membre
              </span>
              <span className="block text-[13px] sm:text-[14px] font-medium truncate">
                Chambre de commerce de la Vallée
              </span>
            </span>
            <Marque className="w-2 h-6" />
          </div>
          <div className="mt-7 sm:mt-9 flex items-end justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-[15px] sm:text-[17px] font-medium truncate">
                Boréal Conseil
              </span>
              <span className="block text-[11px] text-white/60">
                Membre depuis 2021 · Formule PME
              </span>
            </span>
            <span className="tabular-nums text-[11px] text-white/80">2026</span>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-[13px] font-medium text-ink">
            Ma cotisation
          </span>
          <Statut ton="ok">À jour</Statut>
        </div>
        <span className="block mt-1 text-[11px] text-muted">
          Renouvellement en janvier
        </span>
        <span className="block mt-4 text-[13px] font-medium text-ink">
          Mes inscriptions
        </span>
        {[
          "Petit-déjeuner d’affaires · 12 déc.",
          "Soirée du réseau · 9 janv.",
        ].map((t) => (
          <span
            key={t}
            className="flex items-center gap-2 mt-2 text-[12px] text-ink"
          >
            <Check
              size={14}
              strokeWidth={1.5}
              className="text-muted shrink-0"
            />{" "}
            {t}
          </span>
        ))}
      </div>
      <div className={`${CARTE} p-4 hidden @2xl:block`}>
        <span className="block text-[12px] font-medium text-ink mb-2">
          Mises en relation suggérées
        </span>
        {MEMBRES.slice(0, 3).map(([nom, formule]) => (
          <div
            key={nom}
            className="flex items-center gap-2.5 h-12 border-b border-line last:border-b-0"
          >
            <Initiales nom={nom} />
            <span className="flex-1 min-w-0">
              <span className="block text-[12px] font-medium text-ink truncate">
                {nom}
              </span>
              <span className="block text-[11px] text-muted truncate">
                {formule}
              </span>
            </span>
            <span className="h-7 px-2.5 rounded-[6px] grid place-items-center border border-line text-[11px] font-medium text-ink">
              Contacter
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* Espace administrateur de la plateforme : ses Chambres, leurs offres et leurs factures */
const OFFRES: [string, string, number][] = [
  ["Essentiel", "150 $", 11],
  ["Croissance", "250 $", 9],
  ["Réseau", "400 $", 4],
];
const ACTIVES = 24;
const LETTRES_MOIS = ["D", "J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N"];

function EcranTableauGM() {
  const revenus = [52, 55, 54, 60, 63, 61, 68, 72, 70, 78, 84, 92];
  return (
    <>
      <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-2 sm:gap-3">
        <Tuile libelle="Revenu mensuel récurrent" valeur="5 500 $" detail="HT / mois" />
        <Tuile libelle="Encaissé en novembre" valeur="4 850 $" detail="+6 % vs octobre" />
        <Tuile libelle="Chambres actives" valeur={String(ACTIVES)} detail="sur 26" />
        <Tuile libelle="À encaisser" valeur="650 $" detail="2 Chambres en retard" />
      </div>
      <div className="mt-3 grid gap-3 @2xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className={`${CARTE} p-4`}>
          <span className="block text-[12px] font-medium text-ink">
            Revenus de l’abonnement, douze mois
          </span>
          <div className="mt-4 h-[96px] flex items-end gap-1 sm:gap-1.5">
            {revenus.map((h, i) => (
              <span
                key={i}
                className={`pousse-y flex-1 rounded-t-[3px] ${i === revenus.length - 1 ? "bg-success" : "bg-[#e6e3dc]"}`}
                style={{ height: `${h}%`, ...delai(i * 40) }}
              />
            ))}
          </div>
          <div className="mt-2 flex gap-1 sm:gap-1.5">
            {LETTRES_MOIS.map((m, i) => (
              <span key={i} className="flex-1 text-center text-[11px] text-muted">
                {m}
              </span>
            ))}
          </div>
        </div>
        <div className={`${CARTE} p-4 hidden @2xl:block`}>
          <span className="block text-[12px] font-medium text-ink mb-3">Offres</span>
          {OFFRES.map(([nom, , chambres], i) => (
            <div key={nom} className="mb-3 last:mb-0">
              <div className="flex justify-between gap-2 text-[11px] text-muted mb-1">
                <span className="truncate">{nom}</span>
                <span className="tabular-nums">{chambres} Chambres</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#eeebe5]">
                <div
                  className="pousse-x h-full rounded-full bg-marque-nuit"
                  style={{ width: `${(chambres / ACTIVES) * 100}%`, ...delai(200 + i * 90) }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

const CHAMBRES: [string, string, string, "ok" | "attente" | "retard", string][] = [
  ["CV", "Chambre de la Vallée", "Croissance", "ok", "Active"],
  ["DR", "Chambre des Deux-Rives", "Essentiel", "ok", "Active"],
  ["CL", "Chambre du Littoral", "Réseau", "retard", "En retard"],
  ["HV", "Chambre de Haute-Ville", "Croissance", "ok", "Active"],
  ["CC", "Chambre des Collines", "Essentiel", "attente", "Suspendue"],
];

function EcranChambresGM() {
  return (
    <div className={`${CARTE} overflow-hidden`}>
      <div className="flex items-center gap-2 p-3 border-b border-line">
        <span className="flex-1 flex items-center gap-2 h-8 rounded-[8px] border border-line bg-surface-2 px-2.5 text-[12px] text-faint">
          <Search size={14} strokeWidth={1.5} /> Rechercher
        </span>
        <span className="h-8 px-3 rounded-[8px] grid place-items-center text-[12px] font-medium text-white bg-marque-rouge">
          Nouvelle Chambre
        </span>
      </div>
      {CHAMBRES.map(([sigle, nom, offre, ton, statut]) => (
        <div
          key={nom}
          className="flex items-center gap-3 px-3 sm:px-4 h-12 border-b border-line last:border-b-0"
        >
          <span className="grid place-items-center size-8 rounded-[8px] bg-marque-nuit text-[11px] font-medium text-white shrink-0">
            {sigle}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] font-medium text-ink truncate">{nom}</span>
            <span className="block text-[11px] text-muted truncate">Offre {offre}</span>
          </span>
          <span className={`hidden sm:block w-24 h-2 ${PISTE}`} />
          <Statut ton={ton}>{statut}</Statut>
        </div>
      ))}
    </div>
  );
}

function EcranOffresGM() {
  return (
    <div className="grid gap-3 @2xl:grid-cols-3">
      {OFFRES.map(([nom, prix, chambres], i) => (
        <div key={nom} className={`${CARTE} p-4 flex @2xl:flex-col gap-3`}>
          <span className="grid place-items-center w-12 h-12 rounded-[8px] bg-marque-nuit text-[15px] font-medium text-white shrink-0">
            {nom[0]}
          </span>
          <span className="flex-1 min-w-0">
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-medium text-ink truncate">{nom}</span>
              <span className="tabular-nums text-[13px] font-medium text-ink whitespace-nowrap">
                {prix} <span className="text-[11px] font-normal text-muted">/ mois</span>
              </span>
            </span>
            <span className="block mt-3 h-1.5 rounded-full bg-[#eeebe5]">
              <span
                className="pousse-x block h-full rounded-full bg-marque-nuit"
                style={{ width: `${(chambres / ACTIVES) * 100}%`, ...delai(i * 90) }}
              />
            </span>
            <span className="tabular-nums block mt-1.5 text-[11px] text-muted">
              {chambres} Chambres sur {ACTIVES}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

function EcranFacturesGM() {
  const factures: [string, string, string, "ok" | "retard"][] = [
    ["F-0418", "Chambre de la Vallée", "250 $", "ok"],
    ["F-0417", "Chambre des Deux-Rives", "150 $", "ok"],
    ["F-0416", "Chambre du Littoral", "400 $", "retard"],
    ["F-0415", "Chambre de Haute-Ville", "250 $", "ok"],
  ];
  return (
    <>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Tuile libelle="Facturé" valeur="5 500 $" detail="novembre" />
        <Tuile libelle="Encaissé" valeur="4 850 $" detail="22 factures" />
        <Tuile libelle="En retard" valeur="650 $" detail="2 Chambres" />
      </div>
      <div className={`${CARTE} mt-3 overflow-hidden`}>
        {factures.map(([n, nom, montant, ton]) => (
          <div
            key={n}
            className="flex items-center gap-3 px-3 sm:px-4 h-11 border-b border-line last:border-b-0 text-[12px] sm:text-[13px]"
          >
            <span className="tabular-nums w-14 text-muted">{n}</span>
            <span className="flex-1 min-w-0 truncate text-ink">{nom}</span>
            <span className="tabular-nums font-medium text-ink">{montant}</span>
            <Statut ton={ton}>{ton === "ok" ? "Payée" : "En retard"}</Statut>
          </div>
        ))}
      </div>
    </>
  );
}

type EcranVisite = {
  cle: string;
  libelle: string;
  titre: string;
  texte: string;
  Ecran: () => ReactNode;
  menu: number;
};

const ECRANS_GM: EcranVisite[] = [
  {
    cle: "tableau-gm",
    libelle: "Tableau de bord",
    titre: "Tableau de bord",
    texte: "revenu mensuel récurrent, encaissements, Chambres actives et revenus sur douze mois",
    Ecran: EcranTableauGM,
    menu: 0,
  },
  {
    cle: "chambres-gm",
    libelle: "Chambres",
    titre: "Chambres",
    texte: "liste des Chambres, leur offre et leur statut",
    Ecran: EcranChambresGM,
    menu: 1,
  },
  {
    cle: "offres-gm",
    libelle: "Offres",
    titre: "Offres",
    texte: "offres de la plateforme, leur prix et le nombre de Chambres",
    Ecran: EcranOffresGM,
    menu: 2,
  },
  {
    cle: "factures-gm",
    libelle: "Factures",
    titre: "Factures",
    texte: "factures des Chambres, encaissées et en retard",
    Ecran: EcranFacturesGM,
    menu: 1,
  },
];

const ECRANS: EcranVisite[] = [
  {
    cle: "tableau",
    libelle: "Tableau de bord",
    titre: "Tableau de bord",
    texte: "membres à jour, encaissements, événements et demandes d’adhésion",
    Ecran: EcranTableau,
    menu: 0,
  },
  {
    cle: "membres",
    libelle: "Membres",
    titre: "Membres",
    texte: "liste des entreprises membres, leur formule et leur statut",
    Ecran: EcranMembres,
    menu: 1,
  },
  {
    cle: "evenements",
    libelle: "Événements",
    titre: "Événements",
    texte: "événements à venir et inscriptions",
    Ecran: EcranEvenements,
    menu: 2,
  },
  {
    cle: "paiements",
    libelle: "Paiements",
    titre: "Paiements",
    texte: "cotisations encaissées, en attente et payées par carte",
    Ecran: EcranPaiements,
    menu: 3,
  },
  {
    cle: "membre",
    libelle: "Espace membre",
    titre: "Bonjour, Boréal Conseil",
    texte:
      "l’espace d’un membre : sa carte de membre, sa cotisation, ses inscriptions et ses rendez-vous",
    Ecran: EcranMembre,
    menu: -1,
  },
];

const DUREE = 3200;
const SORTIE = 260;

const calme = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** points : les boutons pour passer d'un écran à l'autre ; hauteur : classe de la zone d'écran ; espace : celui d'une Chambre ou celui de l'administrateur de la plateforme */
export function VisiteEspace({ points = true, hauteur = "h-[500px]", espace = "chambre" }: { points?: boolean; hauteur?: string; espace?: "chambre" | "gm" } = {}) {
  const ecrans = espace === "gm" ? ECRANS_GM : ECRANS;
  const [actif, setActif] = useState(0);
  const [sortant, setSortant] = useState(false);
  const [interagi, setInteragi] = useState(false);
  const [pause, setPause] = useState(false);
  const fenetre = useRef<HTMLDivElement>(null);
  const enVue = useRef(false);
  const manuel = useRef(0);
  const o = ecrans[actif];

  useEffect(() => {
    const el = fenetre.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      el.classList.add("est-visible");
      enVue.current = true;
      return;
    }
    const obs = new IntersectionObserver(
      (entrees) => {
        enVue.current = entrees.some((e) => e.isIntersecting);
        if (enVue.current) el.classList.add("est-visible");
      },
      { threshold: 0.15 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (pause || calme()) return;
    let t1 = 0;
    let t2 = 0;
    const tic = () => {
      if (!enVue.current || document.hidden) {
        t1 = window.setTimeout(tic, 800);
        return;
      }
      setSortant(true);
      setInteragi(true);
      t2 = window.setTimeout(() => {
        setActif((a) => (a + 1) % ecrans.length);
        setSortant(false);
      }, SORTIE);
    };
    t1 = window.setTimeout(tic, DUREE);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [pause, actif, ecrans]);

  useEffect(() => () => clearTimeout(manuel.current), []);

  const aller = (i: number) => {
    if (i === actif) return;
    setInteragi(true);
    if (calme()) {
      setActif(i);
      return;
    }
    setSortant(true);
    clearTimeout(manuel.current);
    manuel.current = window.setTimeout(() => {
      setActif(i);
      setSortant(false);
    }, SORTIE);
  };

  return (
    <div
      onPointerEnter={() => setPause(true)}
      onPointerLeave={() => setPause(false)}
      onFocus={() => setPause(true)}
      onBlur={() => setPause(false)}
    >
      <div
        ref={fenetre}
        role="img"
        aria-label={`Illustration de l’espace : ${o.texte}`}
        className="visite @container select-none rounded-2xl border border-line bg-surface shadow-[0_40px_80px_-40px_rgba(0,0,0,0.6)] overflow-hidden"
      >
        <div className="flex items-center gap-2 px-4 h-10 border-b border-line bg-surface-2">
          <span className="size-2.5 rounded-full bg-[#dcd8d0]" />
          <span className="size-2.5 rounded-full bg-[#dcd8d0]" />
          <span className="size-2.5 rounded-full bg-[#dcd8d0]" />
          <span className="ml-3 h-5 flex-1 max-w-[280px] rounded-full bg-surface border border-line" />
        </div>
        <div className={`flex ${hauteur} overflow-hidden`}>
          <div
            className="hidden @md:flex w-[120px] @2xl:w-[180px] shrink-0 flex-col gap-1 p-3"
            style={{
              background:
                o.menu < 0
                  ? "linear-gradient(180deg, #0f1d2c 0%, #006b3c 100%)"
                  : espace === "gm"
                    ? "linear-gradient(180deg, #a3122a 0%, #5c1220 32%, #2a1f26 50%, #123f2d 70%, #007140 100%)"
                    : "linear-gradient(180deg, #8c0a0a 0%, #1d2a36 55%, #006b3c 100%)",
            }}
          >
            <span className="h-2.5 w-16 rounded bg-white/70 mb-4 mt-1" />
            {(espace === "gm" ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5]).map((i) => (
              <span
                key={i}
                className={`h-8 rounded-[6px] flex items-center px-2 transition-colors duration-300 ${i === o.menu ? "bg-white/15" : ""}`}
              >
                <span
                  className="h-2 rounded bg-white/45"
                  style={{ width: `${72 - i * 7}%` }}
                />
              </span>
            ))}
          </div>
          <div
            key={o.cle}
            className={`visite-ecran flex-1 min-w-0 p-4 @2xl:p-6 bg-[#f6f4ef] ${sortant ? "est-sortant" : ""}`}
          >
            <span className={`block h-2 w-20 ${PISTE}`} />
            <span className="block mt-2 mb-4 text-[16px] sm:text-[18px] font-semibold text-ink">
              {o.titre}
            </span>
            <ContexteVisite.Provider value={interagi}>
              <o.Ecran />
            </ContexteVisite.Provider>
          </div>
        </div>
      </div>

      {points ? (
      <div
        role="group"
        aria-label="Écrans de l’aperçu"
        className="mt-5 flex justify-center"
      >
        {ecrans.map((e, i) => (
          <button
            key={e.cle}
            type="button"
            aria-label={e.libelle}
            aria-pressed={i === actif}
            onClick={() => aller(i)}
            className="group grid place-items-center size-11 -mx-1 rounded-full border-0 bg-transparent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marque-nuit"
          >
            <span
              className={`visite-point block h-2 rounded-full transition-[width,background-color] duration-300 ${i === actif ? "est-actif w-6" : "w-2"}`}
            />
          </button>
        ))}
      </div>
      ) : null}
    </div>
  );
}
