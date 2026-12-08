"use client";

import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

const CHAMP =
  "w-full border border-white/20 bg-white/10 text-white placeholder:text-white/45 rounded-lg pl-10 pr-3 py-2.5 text-[13.5px] outline-none focus:border-white/45 focus:bg-white/15";
const ICONE =
  "relative w-9 h-9 shrink-0 rounded-lg flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 bg-transparent border-0 cursor-pointer";

/** Recherche de la barre du haut : un champ à partir de 640 px, une loupe qui l'ouvre sur toute la barre en dessous */
export function RechercheEntete({ action, placeholder, libelle }: { action: string; placeholder: string; libelle: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const valeur = pathname === action ? (params.get("q") ?? "") : "";
  // Ouverte pour l'adresse où on l'a ouverte : elle se referme d'elle-même quand la page change.
  // (La fermer à l'envoi retirerait le formulaire avant que le navigateur ne l'envoie.)
  const lieu = `${pathname}?${params.toString()}`;
  const [ouverteSur, setOuverteSur] = useState<string | null>(null);
  const ouvert = ouverteSur === lieu;
  const fermer = () => setOuverteSur(null);

  const champ = (autoFocus: boolean) => (
    <div className="relative w-full max-w-[420px]">
      <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45 pointer-events-none" aria-hidden />
      <input type="search" name="q" defaultValue={valeur} placeholder={placeholder} aria-label={libelle} autoFocus={autoFocus} className={CHAMP} />
    </div>
  );

  return (
    <>
      <form action={action} className="hidden sm:flex flex-1 justify-center px-2">
        {champ(false)}
      </form>

      <button type="button" onClick={() => setOuverteSur(lieu)} aria-label={libelle} aria-expanded={ouvert} className={`sm:hidden ml-auto ${ICONE}`}>
        <Search size={17} aria-hidden />
      </button>
      {ouvert ? (
        <form
          action={action}
          onKeyDown={(e) => {
            if (e.key === "Escape") fermer();
          }}
          className="sm:hidden absolute inset-0 z-10 flex items-center gap-2 px-4"
          style={{ background: "var(--superieure)" }}
        >
          {champ(true)}
          <button type="button" onClick={fermer} aria-label="Fermer la recherche" className={ICONE}>
            <X size={18} aria-hidden />
          </button>
        </form>
      ) : null}
    </>
  );
}
