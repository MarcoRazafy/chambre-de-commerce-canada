"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { ArrowDown, ArrowUp, Plus, Save, X } from "lucide-react";
import { INPUT } from "@/components/champ-style";
import {
  ajouterFormuleAdhesion,
  descendreFormuleAdhesion,
  enregistrerFormuleAdhesion,
  monterFormuleAdhesion,
  retirerFormuleAdhesion,
} from "@/lib/actions/formules";
import type { Formule } from "@/lib/membership";
import { LIGNE_FORMULE } from "@/components/admin/grille-formules";

const ICONE = "inline-flex items-center justify-center size-9 shrink-0 rounded-[var(--radius-s)] border cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-default";
const NEUTRE = "border-transparent bg-transparent text-muted hover:text-ink hover:bg-surface-3";

function Champs({ f }: { f?: Formule }) {
  return (
    <>
      <input
        name="profil"
        required
        maxLength={120}
        defaultValue={f?.profil ?? ""}
        placeholder={f ? "Type d’adhésion" : "Nouvelle formule"}
        aria-label={f ? `Type d’adhésion : ${f.profil}` : "Type d’adhésion de la nouvelle formule"}
        className={INPUT}
      />
      <span className="relative block w-24 @min-[600px]:w-auto">
        <input
          name="montant"
          required
          inputMode="numeric"
          pattern="[0-9 ]+"
          defaultValue={f ? String(f.montant) : ""}
          placeholder="0"
          aria-label={f ? `Montant par an : ${f.profil}` : "Montant par an de la nouvelle formule"}
          className={`${INPUT} pr-8 tabular-nums`}
        />
        <span aria-hidden className="absolute right-3 top-1/2 -translate-y-1/2 text-[13.6px] font-semibold text-muted pointer-events-none">$</span>
      </span>
    </>
  );
}

function Actions({ f, membres, premiere, derniere, modifiee }: { f: Formule; membres: number; premiere: boolean; derniere: boolean; modifiee: boolean }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex items-center justify-end gap-1 ml-auto" aria-busy={pending}>
      {/* En premier : c'est lui que la touche Entrée déclenche */}
      <button type="submit" disabled={pending} aria-label={`Enregistrer ${f.profil}`} title="Enregistrer" className={`${ICONE} ${modifiee ? "border-transparent bg-accent text-white" : NEUTRE}`}>
        <Save size={15} aria-hidden />
      </button>
      <button type="submit" formAction={monterFormuleAdhesion} formNoValidate disabled={pending || premiere} aria-label={`Monter ${f.profil}`} title="Monter" className={`${ICONE} ${NEUTRE}`}>
        <ArrowUp size={15} aria-hidden />
      </button>
      <button type="submit" formAction={descendreFormuleAdhesion} formNoValidate disabled={pending || derniere} aria-label={`Descendre ${f.profil}`} title="Descendre" className={`${ICONE} ${NEUTRE}`}>
        <ArrowDown size={15} aria-hidden />
      </button>
      <button
        type="submit"
        formAction={retirerFormuleAdhesion}
        formNoValidate
        disabled={pending}
        aria-label={`${membres ? "Archiver" : "Supprimer"} ${f.profil}`}
        title={membres ? "Archiver (ses membres la gardent)" : "Supprimer"}
        onClick={(e) => {
          if (!membres && !window.confirm(`Supprimer la formule « ${f.profil} » ?`)) e.preventDefault();
        }}
        className={`${ICONE} border-transparent bg-transparent text-muted hover:text-bad hover:bg-surface-3`}
      >
        <X size={15} aria-hidden />
      </button>
    </div>
  );
}

/** Une formule proposée : type et montant modifiables sur une ligne ; « Enregistrer » se colore dès que la ligne change */
export function LigneFormule({ f, membres, premiere, derniere, children }: { f: Formule; membres: number; premiere: boolean; derniere: boolean; children: ReactNode }) {
  const [modifiee, setModifiee] = useState(false);
  return (
    <form
      action={enregistrerFormuleAdhesion}
      onInput={(e) => setModifiee([...e.currentTarget.querySelectorAll<HTMLInputElement>("input:not([type=hidden])")].some((i) => i.value !== i.defaultValue))}
      onReset={() => setModifiee(false)}
      className={`${LIGNE_FORMULE} border-b border-line`}
    >
      <input type="hidden" name="formuleId" value={f.id} />
      <Champs f={f} />
      {children}
      <Actions f={f} membres={membres} premiere={premiere} derniere={derniere} modifiee={modifiee} />
    </form>
  );
}

export function NouvelleFormule() {
  return (
    <form action={ajouterFormuleAdhesion} className={`${LIGNE_FORMULE} bg-surface-2`}>
      <Champs />
      <Ajouter />
    </form>
  );
}

function Ajouter() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn-contour btn-contour-sm ml-auto @min-[600px]:col-span-2 text-ink hover:bg-surface disabled:opacity-60">
      <Plus size={14} aria-hidden /> Ajouter
    </button>
  );
}
