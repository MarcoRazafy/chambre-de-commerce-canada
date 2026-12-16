"use client";

import { Check, Ellipsis, Link2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type EntreeMenuPlus =
  | { genre: "lien"; libelle: string; href: string; icone: ReactNode; nouvelOnglet?: boolean; telecharger?: boolean; separe?: boolean }
  | { genre: "copier"; libelle: string; lien: string; separe?: boolean };

const ENTREE = "flex w-full items-center gap-2.5 rounded-lg border-0 bg-transparent px-3 py-2.5 text-left text-[13.5px] font-medium text-ink no-underline cursor-pointer hover:bg-surface-2 [&>svg]:shrink-0 [&>svg]:text-muted";

/** Bouton « Plus » d’un en-tête : les actions secondaires de la page, dans un petit menu */
export function MenuPlus({ entrees }: { entrees: EntreeMenuPlus[] }) {
  const [ouvert, setOuvert] = useState(false);
  const [copie, setCopie] = useState(false);
  const zone = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const fermer = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.key !== "Escape") return;
        setOuvert(false);
        bouton.current?.focus();
      } else if (!zone.current?.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("pointerdown", fermer);
    document.addEventListener("keydown", fermer);
    return () => {
      document.removeEventListener("pointerdown", fermer);
      document.removeEventListener("keydown", fermer);
    };
  }, [ouvert]);

  async function copier(lien: string) {
    try {
      await navigator.clipboard.writeText(lien);
      setCopie(true);
      setTimeout(() => {
        setCopie(false);
        setOuvert(false);
      }, 1200);
    } catch {
      setOuvert(false);
      window.prompt("Copiez le lien :", lien);
    }
  }

  return (
    <div ref={zone} className="relative">
      <button
        ref={bouton}
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        className="btn-contour btn-contour-sm text-ink hover:bg-surface-2"
      >
        <Ellipsis size={15} aria-hidden /> Plus
      </button>
      {ouvert ? (
        <div role="menu" className="anim-echelle origin-top-left absolute left-0 top-full z-30 mt-1.5 flex w-[300px] max-w-[calc(100vw-2rem)] flex-col rounded-[var(--radius-m)] border border-line bg-surface p-1.5 shadow-[0_18px_48px_-18px_rgba(15,29,44,0.45)]">
          {entrees.map((e) => (
            <div key={e.libelle} className={e.separe ? "mt-1 border-t border-line pt-1" : undefined}>
              {e.genre === "lien" ? (
                <a
                  role="menuitem"
                  href={e.href}
                  onClick={() => setOuvert(false)}
                  className={ENTREE}
                  {...(e.nouvelOnglet ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  download={e.telecharger || undefined}
                >
                  {e.icone} {e.libelle}
                </a>
              ) : (
                <button role="menuitem" type="button" onClick={() => copier(e.lien)} className={ENTREE}>
                  {copie ? <Check size={15} className="text-success-strong!" aria-hidden /> : <Link2 size={15} aria-hidden />}
                  <span aria-live="polite">{copie ? "Lien copié" : e.libelle}</span>
                </button>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
