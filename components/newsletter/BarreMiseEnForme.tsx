"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Baseline, Bold, ChevronDown, Eraser, Italic, Link2, List, ListOrdered, Underline } from "lucide-react";
import { COULEURS_FIXES, hex, PALETTE, type Couleur } from "@/lib/lettre-blocs";

const BOUTON = "w-8 h-8 grid place-items-center rounded-md border-0 cursor-pointer";

/** Boutons de mise en forme d'un texte : newsletter, rappels, présentation d'un événement */
export function BarreMiseEnForme({
  commande,
  onLien,
  couleurs = COULEURS_FIXES,
  variables,
  etat,
  className = "",
}: {
  commande: (c: string, v?: string) => void;
  onLien: () => void;
  couleurs?: readonly Couleur[];
  /** Variables du destinataire ; sans elles, pas de bouton « + Variable » */
  variables?: readonly { cle: string; libelle: string }[];
  /** Mises en forme actives là où se trouve le curseur */
  etat?: Record<string, boolean>;
  className?: string;
}) {
  const barre = useRef<HTMLDivElement>(null);
  const [volet, setVolet] = useState<"couleurs" | "variables" | null>(null);

  useEffect(() => {
    if (!volet) return;
    const fermer = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !barre.current?.contains(e.target as Node)) setVolet(null);
    };
    document.addEventListener("mousedown", fermer);
    document.addEventListener("keydown", fermer);
    return () => {
      document.removeEventListener("mousedown", fermer);
      document.removeEventListener("keydown", fermer);
    };
  }, [volet]);

  const bouton = (c: string, libelle: string, icone: ReactNode) => (
    <button type="button" onClick={() => commande(c)} aria-label={libelle} title={libelle} aria-pressed={etat ? Boolean(etat[c]) : undefined} className={`${BOUTON} ${etat?.[c] ? "bg-accent-soft text-accent" : "bg-transparent text-[#16202b] hover:bg-[#f1f4f7]"}`}>
      {icone}
    </button>
  );
  const simple = `${BOUTON} bg-transparent text-[#16202b] hover:bg-[#f1f4f7]`;
  const sep = <span className="w-px h-5 bg-[#e5eaf0] mx-0.5" />;

  return (
    <div ref={barre} role="toolbar" aria-label="Mise en forme du texte" className={`flex flex-wrap items-center gap-0.5 px-1.5 py-1 ${className}`} onMouseDown={(e) => e.preventDefault()}>
      {bouton("bold", "Gras", <Bold size={15} />)}
      {bouton("italic", "Italique", <Italic size={15} />)}
      {bouton("underline", "Souligné", <Underline size={15} />)}
      <span className="relative">
        <button type="button" className={simple} onClick={() => setVolet((v) => (v === "couleurs" ? null : "couleurs"))} aria-expanded={volet === "couleurs"} aria-label="Couleur du texte" title="Couleur du texte (palette)"><Baseline size={15} /></button>
        {volet === "couleurs" ? (
          <span className="absolute top-10 left-0 z-40 grid grid-cols-6 gap-1.5 rounded-xl border border-[#e5eaf0] bg-white p-2 shadow-lg w-[196px]">
            {couleurs.map((c) => (
              <button key={c} type="button" onClick={() => { commande("foreColor", hex(c)); setVolet(null); }} title={PALETTE[c].libelle} aria-label={PALETTE[c].libelle}
                className="w-6 h-6 rounded-full border border-[#d5d8dd] cursor-pointer hover:scale-110 transition-transform" style={{ background: hex(c) }} />
            ))}
          </span>
        ) : null}
      </span>
      {sep}
      {bouton("justifyLeft", "Aligner au début", <AlignLeft size={15} />)}
      {bouton("justifyCenter", "Centrer", <AlignCenter size={15} />)}
      {bouton("justifyRight", "Aligner à la fin", <AlignRight size={15} />)}
      {bouton("justifyFull", "Justifier", <AlignJustify size={15} />)}
      {sep}
      {bouton("insertUnorderedList", "Liste à puces", <List size={15} />)}
      {bouton("insertOrderedList", "Liste numérotée", <ListOrdered size={15} />)}
      <button type="button" className={simple} onClick={onLien} aria-label="Lien" title="Lien"><Link2 size={15} /></button>
      <button type="button" className={simple} onClick={() => commande("removeFormat")} aria-label="Effacer la mise en forme" title="Effacer la mise en forme"><Eraser size={15} /></button>
      {variables ? (
        <>
          {sep}
          <span className="relative">
            <button type="button" onClick={() => setVolet((v) => (v === "variables" ? null : "variables"))} aria-expanded={volet === "variables"} aria-haspopup="menu" title="Insérer une variable"
              className="inline-flex items-center gap-1 h-8 rounded-md border-0 bg-transparent text-[12.5px] font-semibold text-[#16202b] cursor-pointer hover:bg-[#f1f4f7] px-2">
              + Variable <ChevronDown size={13} aria-hidden />
            </button>
            {volet === "variables" ? (
              <span role="menu" className="absolute top-10 left-0 z-40 flex flex-col min-w-[190px] rounded-xl border border-[#e5eaf0] bg-white p-1.5 shadow-lg">
                {variables.map((v) => (
                  <button key={v.cle} type="button" role="menuitem" onClick={() => { commande("insertText", `{${v.cle}}`); setVolet(null); }}
                    className="flex items-center justify-between gap-3 min-h-[34px] px-2.5 rounded-md border-0 bg-transparent text-left whitespace-nowrap text-[13px] text-[#16202b] cursor-pointer hover:bg-[#f1f4f7]">
                    {v.libelle} <span className="text-[11.5px] text-[#8a94a3] font-mono">{`{${v.cle}}`}</span>
                  </button>
                ))}
              </span>
            ) : null}
          </span>
        </>
      ) : null}
    </div>
  );
}
