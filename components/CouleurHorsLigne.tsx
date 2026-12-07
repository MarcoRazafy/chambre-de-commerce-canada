"use client";

import { useEffect } from "react";

const CLE = "alliee-couleur-hors-ligne";

/** La couleur principale retenue lors de la dernière visite (page hors ligne, page d’erreur générale), ou null */
export function couleurRetenue(): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(CLE) ?? "null");
    return typeof v?.couleur === "string" && /^#[0-9a-f]{6}$/i.test(v.couleur) ? v.couleur : null;
  } catch {
    return null;
  }
}

/** Retient la couleur principale de la Chambre pour la page hors ligne (public/hors-ligne.html) et la page d’erreur générale, qui ne joignent pas le serveur */
export function CouleurHorsLigne({ couleur }: { couleur: string | null }) {
  useEffect(() => {
    try {
      if (couleur) localStorage.setItem(CLE, JSON.stringify({ couleur }));
      else localStorage.removeItem(CLE);
    } catch {
      // stockage indisponible (navigation privée) : la page hors ligne garde le rouge
    }
  }, [couleur]);
  return null;
}
