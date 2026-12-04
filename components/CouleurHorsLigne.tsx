"use client";

import { useEffect } from "react";

const CLE = "alliee-couleur-hors-ligne";

/** Retient la couleur principale de la Chambre pour la page hors ligne (public/hors-ligne.html), qui ne joint pas le serveur */
export function CouleurHorsLigne({ couleur, texte }: { couleur: string | null; texte: string | null }) {
  useEffect(() => {
    try {
      if (couleur) localStorage.setItem(CLE, JSON.stringify({ couleur, texte }));
      else localStorage.removeItem(CLE);
    } catch {
      // stockage indisponible (navigation privée) : la page hors ligne garde le rouge
    }
  }, [couleur, texte]);
  return null;
}
