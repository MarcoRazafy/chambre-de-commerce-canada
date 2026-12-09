"use client";

import { ImagePlus } from "lucide-react";
import { useState } from "react";
import { Field } from "@/components/form-bits";
import { EntreeFichier } from "@/components/EnvoisSuivis";

export const BTN_PRIMARY = "btn-action btn-action-sm";
export const BTN_LINE =
  "inline-flex items-center gap-[7px] rounded-[var(--radius-s)] font-semibold cursor-pointer border border-line bg-transparent text-ink hover:bg-surface-2";
export const BTN_DANGER =
  "w-full justify-center inline-flex items-center gap-[7px] rounded-[var(--radius-s)] font-semibold cursor-pointer border border-bad-soft bg-transparent text-bad hover:bg-surface-2 text-[12.4px] px-[11px] py-1.5";

export function ChampImage({
  name,
  label,
  hint,
  apercu,
  ratio,
  contain = false,
  rond = false,
}: {
  name: string;
  label: string;
  hint?: string;
  apercu: string | null;
  ratio: string;
  contain?: boolean;
  rond?: boolean;
}) {
  const [choisi, setChoisi] = useState<string | null>(null);

  return (
    <Field label={label} hint={hint}>
      <div className="flex flex-col gap-2">
        <div
          className={`${ratio} w-full border border-line bg-surface-2 overflow-hidden flex items-center justify-center ${
            rond ? "rounded-full" : "rounded-[var(--radius-s)]"
          }`}
        >
          {apercu ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={apercu}
              alt=""
              className={`w-full h-full ${contain ? "object-contain p-2" : "object-cover"}`}
            />
          ) : (
            <span className="text-[11.5px] text-faint">Aucune image</span>
          )}
        </div>

        <label
          className={`${BTN_LINE} text-[12.2px] px-[11px] py-1.5 justify-center`}
        >
          <ImagePlus size={14} />
          {choisi ? "Changer" : apercu ? "Remplacer" : "Choisir une image"}
          <EntreeFichier
            name={name}
            accept="image/*"
            className="sr-only"
            onChange={(e) => setChoisi(e.target.files?.[0]?.name ?? null)}
          />
        </label>

        {choisi ? (
          <span className="text-[11.5px] text-success-strong truncate">
            {choisi}
          </span>
        ) : null}
      </div>
    </Field>
  );
}
