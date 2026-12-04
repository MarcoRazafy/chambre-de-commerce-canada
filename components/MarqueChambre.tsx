"use client";

import { createContext, useContext, type ReactNode } from "react";

export type Marque = {
  logo: string | null;
  nom: string;
  /** Fond du bandeau des fenêtres ; par défaut celui de la barre latérale */
  fond?: string;
  /** Fond clair : bouton fermer foncé */
  clair?: boolean;
};

// Le logo et le nom de la Chambre, pour le bandeau des fenêtres
const Contexte = createContext<Marque | null>(null);

export function FournisseurMarque({ marque, children }: { marque: Marque; children: ReactNode }) {
  return <Contexte.Provider value={marque}>{children}</Contexte.Provider>;
}

export const useMarque = () => useContext(Contexte);
