"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Check, Share, X } from "lucide-react";
import { useDansApplication, useInstallation } from "@/components/Application";
import { guideDe, reconnaitreAppareil } from "@/lib/installation-application";

const CLE = "invitation-application";
const TRENTE_JOURS = 30 * 24 * 60 * 60 * 1000;
const DELAI = 4000;

type Manuel = "ios" | "safari-mac";
type Etat = { manuel: Manuel | null; ou: "ecran" | "bureau" | "dock" };

function memoriser(refus: boolean) {
  try {
    sessionStorage.setItem(CLE, "1");
    if (refus) localStorage.setItem(CLE, String(Date.now()));
  } catch {}
}

function dejaRepondu(): boolean {
  try {
    if (sessionStorage.getItem(CLE)) return true;
    return Date.now() - Number(localStorage.getItem(CLE) ?? 0) < TRENTE_JOURS;
  } catch {
    return false;
  }
}

const SOUS_TITRES: Record<Etat["ou"], string> = {
  ecran: "Accès direct depuis l’écran d’accueil",
  bureau: "Accès direct depuis le bureau",
  dock: "Accès direct depuis le Dock",
};

export function InvitationApplication({ agent = false }: { agent?: boolean }) {
  const pathname = usePathname();
  const dansApplication = useDansApplication();
  const { possible, installee, installer } = useInstallation();
  const [etat, setEtat] = useState<Etat | null>(null);
  const [ferme, setFerme] = useState(false);
  const [etapes, setEtapes] = useState(false);

  useEffect(() => {
    const minuteur = setTimeout(() => {
      if (dejaRepondu()) return;
      const { appareil, navigateur } = reconnaitreAppareil(navigator.userAgent, navigator.maxTouchPoints > 1);
      const guide = guideDe(appareil, navigateur);
      setEtat({
        manuel: guide === "ios" || guide === "safari-mac" ? guide : null,
        ou: appareil === "ios" || appareil === "android" ? "ecran" : guide === "safari-mac" ? "dock" : "bureau",
      });
    }, DELAI);
    return () => clearTimeout(minuteur);
  }, []);

  if (!etat || ferme || dansApplication || installee || pathname.endsWith("/application")) return null;
  if (!possible && !etat.manuel) return null;

  const fermer = (refus: boolean) => {
    memoriser(refus);
    setFerme(true);
  };

  const accepter = async () => {
    memoriser(false);
    if (possible) {
      setFerme(true);
      if (!(await installer())) memoriser(true);
    } else {
      setEtapes(true);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Installer l’application"
      className={`anim-glisse print:hidden fixed z-[59] left-3 right-3 sm:left-auto sm:right-[84px] sm:w-[400px] sm:bottom-4 mb-[env(safe-area-inset-bottom)] ${
        agent ? "bottom-[84px]" : "bottom-3"
      }`}
    >
      <div className="relative flex items-center gap-3 rounded-[var(--radius-l)] border border-line bg-surface p-3 shadow-[0_18px_48px_-12px_rgba(15,29,44,0.45)]">
        <button
          type="button"
          onClick={() => fermer(false)}
          aria-label="Fermer"
          className="absolute -top-2.5 -right-2.5 grid place-items-center size-6 rounded-full border border-line bg-surface text-muted shadow-sm cursor-pointer hover:text-ink before:absolute before:-inset-2.5 before:content-['']"
        >
          <X size={13} strokeWidth={2.5} aria-hidden />
        </button>
        <Image src="/icones/icone-192.png" alt="" width={44} height={44} className="size-11 shrink-0 rounded-[12px]" />
        <div className="flex-1 min-w-0">
          <p className="m-0 text-[14px] font-semibold leading-5">Installer l’application</p>
          {etapes ? (
            <p className="m-0 mt-0.5 text-[12.5px] leading-[18px] text-muted">
              {etat.manuel === "safari-mac" ? (
                <>
                  Menu <strong className="text-ink">Fichier</strong> › « Ajouter au Dock ».
                </>
              ) : (
                <>
                  Touchez Partager{" "}
                  <Share size={13} className="inline align-[-2px] text-ink" aria-hidden />
                  {" "}(dans « ⋯ » sur iOS 26), puis « Sur l’écran d’accueil ».
                </>
              )}
            </p>
          ) : (
            <p className="m-0 text-[12.5px] leading-[18px] text-muted">{SOUS_TITRES[etat.ou]}</p>
          )}
        </div>
        {etapes ? null : (
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fermer(true)}
              aria-label="Plus tard"
              title="Plus tard"
              className="grid place-items-center size-10 rounded-[10px] bg-surface-2 text-ink cursor-pointer transition-colors hover:bg-line"
            >
              <X size={19} strokeWidth={2.5} aria-hidden />
            </button>
            <button
              type="button"
              onClick={accepter}
              aria-label="Installer"
              title="Installer"
              className="grid place-items-center size-10 rounded-[10px] bg-success text-white cursor-pointer transition-colors hover:bg-success-strong"
            >
              <Check size={21} strokeWidth={2.75} aria-hidden />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
