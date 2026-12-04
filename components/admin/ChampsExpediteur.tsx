"use client";

import { useState } from "react";
import { INPUT } from "@/components/champ-style";
import { Field } from "@/components/form-bits";
import { AVANT_SUFFIXE, AvecSuffixe } from "@/components/admin/reglages";

/** Nom et adresse de l’expéditeur, avec la ligne telle qu’elle apparaît dans une boîte de réception */
export function ChampsExpediteur({
  nom,
  nomParDefaut,
  domaine,
  locale,
  valide,
  adresseRepli,
}: {
  nom: string;
  nomParDefaut: string;
  domaine: string;
  locale: string;
  valide: boolean;
  adresseRepli: string;
}) {
  const [n, setN] = useState(nom);
  const [l, setL] = useState(locale);
  const affiche = n.trim() || nomParDefaut;
  const adresse = domaine && valide && l.trim() ? `${l.trim()}@${domaine}` : adresseRepli;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom de l’expéditeur">
          <input name="expediteurNom" maxLength={100} value={n} onChange={(e) => setN(e.target.value)} placeholder={nomParDefaut} className={INPUT} />
        </Field>
        {domaine ? (
          <Field label="Adresse d’expédition">
            <AvecSuffixe suffixe={`@${domaine}`}>
              <input
                name="expediteurLocale"
                maxLength={254}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                value={l}
                onChange={(e) => setL(e.target.value)}
                placeholder="contact"
                className={`${INPUT} ${AVANT_SUFFIXE}`}
              />
            </AvecSuffixe>
          </Field>
        ) : null}
      </div>

      <div>
        <span className="block text-[12.3px] font-semibold text-muted mb-1.5">Aperçu</span>
        <div className="flex items-center gap-3 rounded-[var(--radius-s)] border border-line bg-surface-2/60 px-3.5 py-3">
          <span className="grid place-items-center size-9 shrink-0 rounded-full bg-accent text-white text-[14px] font-bold" aria-hidden>
            {affiche.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 flex items-baseline gap-2 min-w-0 text-[13.5px]">
              <b className="truncate text-ink">{affiche}</b>
              <span className="truncate text-[12.5px] text-muted">&lt;{adresse}&gt;</span>
            </p>
            <span className="block mt-1.5 h-2 w-2/5 max-w-[220px] rounded-full bg-line" aria-hidden />
          </div>
        </div>
      </div>
    </>
  );
}
