"use client";

import { createContext, useContext, type ReactNode } from "react";

export type Marque = { logo: string | null; nom: string };

// Le logo et le nom de la Chambre, pour les fenêtres qui affichent un bandeau
const Contexte = createContext<Marque | null>(null);

export function FournisseurMarque({ marque, children }: { marque: Marque; children: ReactNode }) {
  return <Contexte.Provider value={marque}>{children}</Contexte.Provider>;
}

export const useMarque = () => useContext(Contexte);
