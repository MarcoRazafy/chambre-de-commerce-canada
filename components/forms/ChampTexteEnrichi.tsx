"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BarreMiseEnForme } from "@/components/newsletter/BarreMiseEnForme";
import { BLANC, contraste, CONTRASTE_MIN } from "@/lib/couleurs";
import { COULEURS_FIXES, echapper, hex, urlSure } from "@/lib/lettre-blocs";
import { depuisEditeur, enHtmlEnrichi, lireBlocs } from "@/lib/texte-enrichi";

/** Les teintes pâles de la newsletter ne se lisent pas sur le fond blanc des pages */
const COULEURS = COULEURS_FIXES.filter((c) => contraste(hex(c), BLANC) >= CONTRASTE_MIN);
const SUIVIES = ["bold", "italic", "underline", "justifyCenter", "justifyRight", "justifyFull", "insertUnorderedList", "insertOrderedList"];

/** Champ de texte avec barre de mise en forme ; envoie du HTML réduit (lib/texte-enrichi) */
export function ChampTexteEnrichi({ name, libelle, initial = "", placeholder }: { name: string; libelle: string; initial?: string; placeholder?: string }) {
  const id = useId();
  const zone = useRef<HTMLDivElement>(null);
  const [depart] = useState(() => enHtmlEnrichi(lireBlocs(initial)));
  const [html, setHtml] = useState(depart);
  const [vide, setVide] = useState(!depart);
  const [etat, setEtat] = useState<Record<string, boolean>>({});

  const relire = () => {
    const z = zone.current;
    if (!z) return;
    setHtml(depuisEditeur(z.innerHTML));
    setVide(!z.textContent && !z.querySelector("li") && z.children.length < 2);
  };

  useEffect(() => {
    const suivre = () => {
      const z = zone.current;
      const dedans = z?.contains(document.getSelection()?.anchorNode ?? null) ?? false;
      setEtat((avant) => {
        const suite = Object.fromEntries(SUIVIES.map((c) => [c, dedans && document.queryCommandState(c)]));
        return SUIVIES.every((c) => Boolean(avant[c]) === suite[c]) ? avant : suite;
      });
    };
    document.addEventListener("selectionchange", suivre);
    return () => document.removeEventListener("selectionchange", suivre);
  }, []);

  // Balises (<b>, <i>, <u>) et non styles : le nettoyage ne garde pas les styles de police
  const regler = () => {
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand("defaultParagraphSeparator", false, "p");
  };
  const commande = (c: string, v?: string) => {
    zone.current?.focus();
    regler();
    document.execCommand(c, false, v);
    relire();
    document.dispatchEvent(new Event("selectionchange"));
  };

  const lier = () => {
    zone.current?.focus();
    const selection = document.getSelection();
    const noeud = selection?.anchorNode;
    const actuel = (noeud instanceof Element ? noeud : noeud?.parentElement)?.closest("a");
    const ancien = actuel && zone.current?.contains(actuel) ? actuel : null;
    const saisie = window.prompt(ancien ? "Adresse du lien (https://…). Laissez vide pour le retirer." : "Adresse du lien (https://…)", ancien?.getAttribute("href") ?? "");
    if (saisie === null) return;
    if (ancien) selection?.selectAllChildren(ancien);
    if (!saisie.trim()) {
      if (ancien) commande("unlink");
      return;
    }
    const url = urlSure(saisie);
    if (!url) return window.alert("Adresse non reconnue. Exemple : https://www.entreprise.com");
    if (selection?.isCollapsed) commande("insertHTML", `<a href="${echapper(url)}">${echapper(saisie.trim())}</a>`);
    else commande("createLink", url);
  };

  return (
    <div>
      <span id={id} className="block text-[12.3px] font-semibold text-muted mb-1.5">
        {libelle}
      </span>
      {/* Le texte avant la barre : la touche Tab y mène directement */}
      <div className="flex flex-col-reverse rounded-[var(--radius-s)] border border-line-champ bg-surface focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25">
        <div
          ref={zone}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline
          aria-labelledby={id}
          data-invite={vide ? placeholder : undefined}
          onFocus={regler}
          onInput={relire}
          onPaste={(e) => {
            e.preventDefault();
            document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
          }}
          onDrop={(e) => e.preventDefault()}
          dangerouslySetInnerHTML={{ __html: depart }}
          className="relative min-h-[160px] px-3 py-2.5 text-[13.6px] leading-relaxed text-ink cursor-text outline-none! [overflow-wrap:anywhere] data-invite:before:absolute data-invite:before:pointer-events-none data-invite:before:text-ink/50 data-invite:before:content-[attr(data-invite)] [&_p]:m-0 [&>*+*]:mt-2.5! [&_a]:text-accent [&_a]:underline [&_ul]:m-0 [&_ul]:pl-5 [&_ul]:list-disc [&_ol]:m-0 [&_ol]:pl-5 [&_ol]:list-decimal"
        />
        <BarreMiseEnForme commande={commande} onLien={lier} couleurs={COULEURS} etat={etat} className="border-b border-line" />
      </div>
      <input type="hidden" name={name} value={html} />
    </div>
  );
}
