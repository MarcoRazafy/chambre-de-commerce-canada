"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

const CHAMP = "w-[88px] rounded-[var(--radius-s)] border border-line bg-surface text-ink px-3 py-2.5 text-[13.6px] outline-none focus:border-accent";

export function ChoixJours({ initiaux, max, plafond }: { initiaux: number[]; max: number; plafond: number }) {
  const [lignes, setLignes] = useState(() => (initiaux.length ? initiaux : [7]).map((j, i) => ({ cle: `i${i}`, valeur: String(j) })));

  const ajouter = () => {
    const derniere = Number(lignes[lignes.length - 1]?.valeur) || 0;
    setLignes((l) => [...l, { cle: crypto.randomUUID(), valeur: String(Math.min(max, derniere ? derniere * 2 : 7)) }]);
  };

  return (
    <div className="flex flex-col gap-2">
      {lignes.map((l, i) => (
        <div key={l.cle} className="flex items-center gap-2">
          <input
            type="number"
            name="jours"
            required
            min={1}
            max={max}
            value={l.valeur}
            onChange={(e) => setLignes((ls) => ls.map((x) => (x.cle === l.cle ? { ...x, valeur: e.target.value } : x)))}
            aria-label={`Jour ${i + 1}`}
            className={CHAMP}
          />
          <span className="text-[13px] text-muted">jours</span>
          {lignes.length > 1 ? (
            <button
              type="button"
              onClick={() => setLignes((ls) => ls.filter((x) => x.cle !== l.cle))}
              aria-label="Retirer ce jour"
              className="ml-auto grid place-items-center w-8 h-8 rounded-[var(--radius-s)] border-0 bg-transparent text-faint hover:text-bad hover:bg-surface-2 cursor-pointer"
            >
              <X size={15} />
            </button>
          ) : null}
        </div>
      ))}
      {lignes.length < plafond ? (
        <button
          type="button"
          onClick={ajouter}
          className="self-start inline-flex items-center gap-1.5 border-0 bg-transparent p-0 text-[13px] font-semibold text-accent hover:underline cursor-pointer"
        >
          <Plus size={14} /> Ajouter un jour
        </button>
      ) : null}
    </div>
  );
}
