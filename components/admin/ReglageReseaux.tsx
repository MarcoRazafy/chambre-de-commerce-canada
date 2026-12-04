"use client";

import { useRef, useState } from "react";
import { INPUT } from "@/components/champ-style";
import { RESEAUX, type Reseau } from "@/lib/lettre-blocs";

const LIBELLES: Record<Reseau, { libelle: string; exemple: string }> = {
  facebook: { libelle: "Facebook", exemple: "facebook.com/votre-page" },
  youtube: { libelle: "YouTube", exemple: "youtube.com/@votre-chaine" },
  linkedin: { libelle: "LinkedIn", exemple: "linkedin.com/company/votre-entreprise" },
  instagram: { libelle: "Instagram", exemple: "instagram.com/votre-compte" },
  tiktok: { libelle: "TikTok", exemple: "tiktok.com/@votre-compte" },
};

/** Liens des réseaux (dans l’ordre des icônes du courriel) et aperçu du bas d’un courriel */
export function ReglageReseaux({ initiales }: { initiales: Record<Reseau, string> }) {
  const [v, setV] = useState(initiales);
  const champs = useRef<Partial<Record<Reseau, HTMLInputElement | null>>>({});
  const remplis = RESEAUX.filter((r) => v[r].trim());

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px] items-start">
      <div className="grid gap-4 sm:grid-cols-2">
        {RESEAUX.map((r) => (
          <div key={r} className="flex items-end gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/marque/reseaux/${r}-${v[r].trim() ? "encre" : "brume"}.png`} alt="" width={40} height={40} className="block size-10 shrink-0 rounded-full" />
            <label className="block min-w-0 flex-1">
              <span className="block text-[12.3px] font-semibold text-muted mb-1.5">{LIBELLES[r].libelle}</span>
              <input
                ref={(e) => {
                  champs.current[r] = e;
                }}
                name={r}
                inputMode="url"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                maxLength={500}
                value={v[r]}
                onChange={(e) => setV((x) => ({ ...x, [r]: e.target.value }))}
                placeholder={LIBELLES[r].exemple}
                className={INPUT}
              />
            </label>
          </div>
        ))}
      </div>

      <div>
        <span className="block text-[12.3px] font-semibold text-muted mb-1.5">Aperçu</span>
        <div className="rounded-[var(--radius-m)] border border-line bg-surface overflow-hidden" aria-hidden>
          <div className="flex flex-col gap-2 px-5 py-5">
            <span className="h-2.5 w-1/2 rounded-full bg-line" />
            <span className="h-2 w-full rounded-full bg-surface-3" />
            <span className="h-2 w-5/6 rounded-full bg-surface-3" />
            <span className="h-2 w-2/3 rounded-full bg-surface-3" />
          </div>
          <div className="flex justify-center gap-2 flex-wrap bg-[#f1f4f7] px-4 py-5">
            {(remplis.length ? remplis : RESEAUX).map((r) => (
              <button
                key={r}
                type="button"
                tabIndex={-1}
                onClick={() => champs.current[r]?.focus()}
                className={`p-0 border-0 bg-transparent rounded-full cursor-pointer transition-opacity ${remplis.length ? "hover:opacity-80" : "opacity-25"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/marque/reseaux/${r}-rouge.png`} alt="" width={36} height={36} className="block size-9" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
