"use client";

import { useState } from "react";
import { prixBillet, type Billet } from "@/lib/billets-evenement";

export const premierBilletLibre = (billets: Billet[]) => billets.find((b) => b.restantes !== 0) ?? null;

export function ChoixBillet({
  billets,
  onPrix,
  onChoix,
  afficherPlaces = true,
}: {
  billets: Billet[];
  onPrix?: (prix: number) => void;
  /** Le billet choisi, pour qui garde le choix hors du formulaire (encadré de la page publique) */
  onChoix?: (billet: Billet) => void;
  afficherPlaces?: boolean;
}) {
  const [choisi, setChoisi] = useState(premierBilletLibre(billets)?.id ?? "");
  if (billets.length === 1) return <input type="hidden" name="billet" value={billets[0].id} />;

  return (
    <fieldset className="m-0 p-0 border-0 min-w-0">
      <legend className="text-[12.5px] font-semibold text-ink mb-1.5">Votre billet</legend>
      <div className="flex flex-col gap-2">
        {billets.map((b) => {
          const complet = b.restantes === 0;
          return (
            <label
              key={b.id}
              className={`flex items-center justify-between gap-3 rounded-[var(--radius-s)] border border-line bg-surface px-3.5 py-2.5 has-[:checked]:border-accent has-[:checked]:bg-accent-soft ${complet ? "opacity-55 cursor-not-allowed" : "cursor-pointer hover:border-faint"}`}
            >
              <span className="flex items-center gap-2.5 min-w-0 text-[13.5px] text-ink">
                <input
                  type="radio"
                  name="billet"
                  value={b.id}
                  required
                  disabled={complet}
                  checked={choisi === b.id}
                  onChange={() => {
                    setChoisi(b.id);
                    onPrix?.(b.prix);
                    onChoix?.(b);
                  }}
                  className="size-4 shrink-0 accent-[var(--accent)]"
                />
                <span className="min-w-0">
                  <span className="block font-semibold">{b.nom}</span>
                  {complet ? (
                    <span className="block text-[12px] text-bad">Complet</span>
                  ) : afficherPlaces && b.restantes !== null && b.restantes <= 10 ? (
                    <span className="block text-[12px] text-muted">Plus que {b.restantes} place{b.restantes > 1 ? "s" : ""}</span>
                  ) : null}
                </span>
              </span>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums text-ink">{prixBillet(b.prix)}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
