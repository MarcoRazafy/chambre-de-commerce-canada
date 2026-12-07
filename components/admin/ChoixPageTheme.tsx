"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CalendarDays, Check, ChevronDown, LayoutDashboard, LogIn } from "lucide-react";

/** Les pages que le thème habille : on en choisit une à la fois pour la régler et la voir en aperçu */
export type PageTheme = "espaces" | "connexion" | "evenements";

export const PAGES_THEME: { id: PageTheme; libelle: string; Icone: typeof LayoutDashboard }[] = [
  { id: "espaces", libelle: "Espaces", Icone: LayoutDashboard },
  { id: "connexion", libelle: "Connexion & adhésion", Icone: LogIn },
  { id: "evenements", libelle: "Pages des événements", Icone: CalendarDays },
];

const Contexte = createContext<{ page: PageTheme; choisir: (p: PageTheme) => void } | null>(null);

/** Partage la page choisie entre le sélecteur (en-tête du panneau) et les réglages */
export function FournisseurPageTheme({ children }: { children: ReactNode }) {
  const [page, choisir] = useState<PageTheme>("espaces");
  return <Contexte.Provider value={{ page, choisir }}>{children}</Contexte.Provider>;
}

/** La page choisie ; sans fournisseur, un choix propre au composant */
export function usePageTheme(): { page: PageTheme; choisir: (p: PageTheme) => void } {
  const local = useState<PageTheme>("espaces");
  return useContext(Contexte) ?? { page: local[0], choisir: local[1] };
}

/** Sélecteur de page, comme celui d’un éditeur de thème : une liste déroulante plutôt qu’une seconde rangée d’onglets */
export function ChoixPageTheme() {
  const { page, choisir } = usePageTheme();
  const [ouvert, setOuvert] = useState(false);
  const cadre = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const options = useRef<(HTMLLIElement | null)[]>([]);
  const id = useId();
  const actuelle = PAGES_THEME.find((p) => p.id === page) ?? PAGES_THEME[0];

  useEffect(() => {
    if (!ouvert) return;
    options.current[PAGES_THEME.findIndex((p) => p.id === page)]?.focus();
    const dehors = (e: PointerEvent) => {
      if (!cadre.current?.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("pointerdown", dehors);
    return () => document.removeEventListener("pointerdown", dehors);
  }, [ouvert, page]);

  const fermer = () => {
    setOuvert(false);
    bouton.current?.focus();
  };
  const prendre = (p: PageTheme) => {
    choisir(p);
    fermer();
  };
  const surTouche = (e: KeyboardEvent<HTMLLIElement>, i: number) => {
    const n = PAGES_THEME.length;
    const cible = ({ ArrowDown: (i + 1) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 } as Record<string, number>)[e.key];
    if (cible !== undefined) {
      e.preventDefault();
      options.current[cible]?.focus();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      prendre(PAGES_THEME[i].id);
    } else if (e.key === "Escape") {
      e.preventDefault();
      fermer();
    } else if (e.key === "Tab") setOuvert(false);
  };

  return (
    <div ref={cadre} className="relative flex items-center gap-2.5">
      <span id={`${id}-etiquette`} className="text-[12.5px] font-semibold text-muted">
        Page
      </span>
      <button
        ref={bouton}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={ouvert}
        aria-controls={`${id}-liste`}
        aria-labelledby={`${id}-etiquette ${id}-valeur`}
        onClick={() => setOuvert((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOuvert(true);
          }
        }}
        className={`inline-flex items-center gap-2 min-h-[38px] rounded-[var(--radius-s)] border bg-surface pl-3 pr-2.5 text-[13.5px] font-semibold text-ink cursor-pointer transition-[border-color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${ouvert ? "border-accent ring-2 ring-accent/20" : "border-line-champ hover:border-faint"}`}
      >
        <actuelle.Icone size={15} className="text-accent" aria-hidden />
        <span id={`${id}-valeur`}>{actuelle.libelle}</span>
        <ChevronDown size={15} aria-hidden className={`ml-1 text-muted transition-transform duration-150 ${ouvert ? "rotate-180" : ""}`} />
      </button>
      <ul
        id={`${id}-liste`}
        role="listbox"
        aria-labelledby={`${id}-etiquette`}
        hidden={!ouvert}
        className="absolute right-0 top-[calc(100%+6px)] z-30 m-0 min-w-[248px] list-none rounded-[var(--radius-m)] border border-line bg-surface p-1 shadow-[0_12px_32px_-12px_rgba(15,29,44,0.35)]"
      >
        {PAGES_THEME.map((p, i) => {
          const choisie = p.id === page;
          return (
            <li
              key={p.id}
              ref={(el) => {
                options.current[i] = el;
              }}
              role="option"
              aria-selected={choisie}
              tabIndex={-1}
              onClick={() => prendre(p.id)}
              onKeyDown={(e) => surTouche(e, i)}
              className={`flex items-center gap-2.5 rounded-[var(--radius-s)] px-2.5 py-2 text-[13.5px] cursor-pointer hover:bg-surface-2 focus:bg-surface-2 focus-visible:-outline-offset-2! ${choisie ? "font-semibold text-ink" : "text-muted"}`}
            >
              <p.Icone size={15} aria-hidden className={choisie ? "text-accent" : ""} />
              <span className="flex-1">{p.libelle}</span>
              {choisie ? <Check size={15} className="text-accent" aria-hidden /> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
