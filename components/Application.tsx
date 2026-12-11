"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";

const EN_APPLICATION = "(display-mode: standalone)";

function suivreMode(rappel: () => void) {
  const requete = window.matchMedia(EN_APPLICATION);
  requete.addEventListener("change", rappel);
  return () => requete.removeEventListener("change", rappel);
}

export function lireMode(): boolean {
  return (
    window.matchMedia(EN_APPLICATION).matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

export function useDansApplication(): boolean {
  return useSyncExternalStore(suivreMode, lireMode, () => false);
}

type Consigne = "ios" | "mac" | null;

export function lireConsigne(): Consigne {
  const ua = navigator.userAgent;
  const ipad =
    navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  if (/iphone|ipad|ipod/i.test(ua) || ipad) return "ios";
  if (
    /macintosh/i.test(ua) &&
    /safari/i.test(ua) &&
    !/chrome|chromium|edg|firefox/i.test(ua)
  ) {
    return "mac";
  }
  return null;
}

type InvitationInstallation = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let invitation: InvitationInstallation | null = null;
let installeeIci = false;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((rappel) => rappel());

function suivreInstallation(rappel: () => void) {
  abonnes.add(rappel);
  return () => {
    abonnes.delete(rappel);
  };
}

export function useInstallation() {
  const possible = useSyncExternalStore(suivreInstallation, () => invitation !== null, () => false);
  const installee = useSyncExternalStore(suivreInstallation, () => installeeIci, () => false);
  async function installer(): Promise<boolean> {
    const e = invitation;
    if (!e) return false;
    invitation = null;
    prevenir();
    await e.prompt();
    const acceptee = (await e.userChoice).outcome === "accepted";
    if (acceptee) {
      installeeIci = true;
      prevenir();
    }
    return acceptee;
  }
  return { possible, installee, installer };
}

export function EnregistrementApplication() {
  useEffect(() => {
    const garder = (e: Event) => {
      invitation = e as InvitationInstallation;
      prevenir();
    };
    const installee = () => {
      invitation = null;
      installeeIci = true;
      prevenir();
    };
    window.addEventListener("beforeinstallprompt", garder);
    window.addEventListener("appinstalled", installee);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {});
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", garder);
      window.removeEventListener("appinstalled", installee);
    };
  }, []);
  return null;
}

export function LienSite({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const dansApplication = useDansApplication();
  if (dansApplication) return <span className={className}>{children}</span>;
  return (
    <Link href="/" aria-label="Accueil" className={className}>
      {children}
    </Link>
  );
}
