"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, EllipsisVertical, Laptop, LogIn, MonitorDown, Share, Smartphone, Tablet } from "lucide-react";
import { useDansApplication, useInstallation } from "@/components/Application";
import { Card } from "@/components/ui";
import {
  guideDe,
  NOMS_APPAREILS,
  NOMS_NAVIGATEURS,
  reconnaitreAppareil,
  type Appareil,
  type Guide,
  type Navigateur,
} from "@/lib/installation-application";

function Picto({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="inline-grid place-items-center align-[-5px] size-[22px] mx-0.5 rounded-md border border-line bg-surface-2 text-ink">
      {children}
    </span>
  );
}

const GUIDES: Record<Guide, { titre: string; sousTitre: string; icone: ReactNode; navigateur: string; etapes: ReactNode[]; autre?: ReactNode }> = {
  chromium: {
    titre: "Chrome ou Edge",
    sousTitre: "Windows, Mac, Linux, Chromebook",
    icone: <Laptop size={20} />,
    navigateur: "Chrome ou Edge",
    etapes: [
      <>
        Cliquez sur l’icône d’installation <Picto><MonitorDown size={14} /></Picto> à droite de la barre d’adresse.
      </>,
      "Confirmez avec « Installer ».",
      "Épinglez l’application à la barre des tâches ou au Dock.",
    ],
  },
  "safari-mac": {
    titre: "Safari",
    sousTitre: "Mac, macOS Sonoma ou plus récent",
    icone: <Laptop size={20} />,
    navigateur: "Safari",
    etapes: [
      <>
        Menu <strong>Fichier</strong> › « Ajouter au Dock ».
      </>,
      "Confirmez avec « Ajouter ».",
    ],
  },
  android: {
    titre: "Android",
    sousTitre: "Chrome",
    icone: <Smartphone size={20} />,
    navigateur: "Chrome",
    etapes: [
      <>
        Touchez le menu <Picto><EllipsisVertical size={14} /></Picto> en haut à droite.
      </>,
      "Touchez « Installer l’application » ou « Ajouter à l’écran d’accueil », puis « Installer ».",
    ],
    autre: <>Samsung Internet : menu ≡ › « Ajouter la page à » › « Écran d’accueil ».</>,
  },
  ios: {
    titre: "iPhone et iPad",
    sousTitre: "Safari",
    icone: <Tablet size={20} />,
    navigateur: "Safari",
    etapes: [
      <>
        Touchez Partager <Picto><Share size={13} /></Picto>, dans le menu « ⋯ » sur iOS 26.
      </>,
      "Touchez « Sur l’écran d’accueil », puis « Ajouter ».",
    ],
  },
};

const ORDINATEUR: Guide[] = ["chromium", "safari-mac"];
const MOBILE: Guide[] = ["android", "ios"];

function Etapes({ guide, depuisSite }: { guide: Guide; depuisSite: boolean }) {
  const g = GUIDES[guide];
  const premiere = depuisSite ? `Connectez-vous à votre espace dans ${g.navigateur}.` : `Ouvrez cette page dans ${g.navigateur}.`;
  return (
    <>
      <ol className="m-0 p-0 list-none flex flex-col gap-3">
        {[premiere, ...g.etapes].map((etape, i) => (
          <li key={i} className="flex gap-3 text-[13.6px] leading-6">
            <span className="grid place-items-center size-6 shrink-0 rounded-full bg-accent-soft text-accent text-[12px] font-bold">{i + 1}</span>
            <span className="min-w-0">{etape}</span>
          </li>
        ))}
      </ol>
      {g.autre ? <p className="m-0 mt-3 text-[12.5px] text-muted">{g.autre}</p> : null}
    </>
  );
}

function CarteGuide({ guide, depuisSite }: { guide: Guide; depuisSite: boolean }) {
  const g = GUIDES[guide];
  return (
    <Card className="p-5">
      <div className="flex items-center gap-3 mb-4">
        <span className="grid place-items-center size-10 shrink-0 rounded-xl bg-surface-2 text-ink">{g.icone}</span>
        <div className="min-w-0">
          <h3 className="m-0 text-[15px] font-semibold">{g.titre}</h3>
          <p className="m-0 text-[12.5px] text-muted">{g.sousTitre}</p>
        </div>
      </div>
      <Etapes guide={guide} depuisSite={depuisSite} />
    </Card>
  );
}

const sansAbonnement = () => () => {};
function lireAppareil(): string {
  const { appareil, navigateur } = reconnaitreAppareil(navigator.userAgent, navigator.maxTouchPoints > 1);
  return `${appareil ?? ""}|${navigateur}`;
}

export function InstallerApplication({ depuisSite = false }: { depuisSite?: boolean }) {
  const cle = useSyncExternalStore(sansAbonnement, lireAppareil, () => "");
  const dansApplication = useDansApplication();
  const installation = useInstallation();
  const [a, n] = cle.split("|");
  const appareil = (a || null) as Appareil | null;
  const navigateur = (n || "autre") as Navigateur;
  const guide = cle ? guideDe(appareil, navigateur) : null;
  const mobile = appareil === "android" || appareil === "ios";
  const deja = !depuisSite && (dansApplication || installation.installee);
  const possible = !depuisSite && installation.possible;

  const groupes = [
    { titre: "Ordinateur", guides: ORDINATEUR.filter((g) => g !== guide) },
    { titre: "Téléphone et tablette", guides: MOBILE.filter((g) => g !== guide) },
  ];

  return (
    <div className="flex flex-col gap-8">
      {cle ? (
        <Card className="p-5 sm:p-6 border-accent/30">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="grid place-items-center size-12 shrink-0 rounded-[14px] bg-accent text-white">
              {mobile ? <Smartphone size={22} /> : <Laptop size={22} />}
            </span>
            <div className="flex-1 min-w-[180px]">
              <p className="m-0 text-[12.5px] text-muted">Cet appareil</p>
              <p className="m-0 text-[17px] font-semibold">
                {appareil ? NOMS_APPAREILS[appareil] : "Appareil"} · {NOMS_NAVIGATEURS[navigateur]}
              </p>
            </div>
            {deja ? (
              <p className="m-0 flex items-center gap-2 text-[14px] font-semibold text-success">
                <CheckCircle2 size={18} aria-hidden /> L’application est installée
              </p>
            ) : possible ? (
              <button type="button" onClick={installation.installer} className="btn-action">
                <MonitorDown size={17} aria-hidden /> Installer l’application
              </button>
            ) : depuisSite ? (
              <Link href="/connexion" className="btn-action no-underline">
                <LogIn size={17} aria-hidden /> Se connecter
              </Link>
            ) : null}
          </div>
          {!deja && !possible ? (
            <div className="mt-5 pt-5 border-t border-line">
              {guide ? (
                <Etapes guide={guide} depuisSite={depuisSite} />
              ) : (
                <p className="m-0 text-[13.6px]">Ce navigateur ne permet pas d’installer l’application : ouvrez cette page dans Chrome ou Edge.</p>
              )}
            </div>
          ) : null}
        </Card>
      ) : null}

      {groupes.map((groupe) => (
        <section key={groupe.titre}>
          <h2 className="m-0 mb-3 text-[16px] font-semibold">{groupe.titre}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {groupe.guides.map((g) => (
              <CarteGuide key={g} guide={g} depuisSite={depuisSite} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
