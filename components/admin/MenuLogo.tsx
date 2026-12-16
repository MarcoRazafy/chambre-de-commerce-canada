"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Eraser, ImagePlus, LoaderCircle, Palette, Pencil, Trash2 } from "lucide-react";
import { JetonsEnvoyes } from "@/components/EnvoisSuivis";
import { FichierDeSecours, useChangementImage } from "@/components/admin/IconesImageChambre";
import { changerFondLogo, changerImageChambre, retirerFondLogo } from "@/lib/actions/profil-chambre";

const TEINTES = [
  { valeur: "", nom: "Blanc", css: "#ffffff" },
  { valeur: "#f1f5f9", nom: "Gris clair", css: "#f1f5f9" },
  { valeur: "#64748b", nom: "Gris", css: "#64748b" },
  { valeur: "#0f1d2c", nom: "Bleu nuit", css: "#0f1d2c" },
  { valeur: "#111111", nom: "Noir", css: "#111111" },
];

const ENTREE =
  "flex w-full items-center gap-2.5 rounded-lg border-0 bg-transparent px-3 py-2.5 text-left text-[13.5px] font-medium text-ink cursor-pointer hover:bg-surface-2 [&>svg]:shrink-0 [&>svg]:text-muted";

/** Signale au menu qu’un de ses formulaires est en cours d’enregistrement */
function Temoin({ dire }: { dire: (enCours: boolean) => void }) {
  const { pending } = useFormStatus();
  useEffect(() => {
    dire(pending);
    // Un formulaire qui disparaît une fois son action faite (« Retirer le logo ») ne doit pas laisser le crayon occupé
    if (pending) return () => dire(false);
  }, [pending, dire]);
  return null;
}

/** Crayon au coin du logo de la Chambre : changer l’image, ôter son arrière-plan, choisir le fond, retirer le logo */
export function MenuLogo({ personnalisee, fond }: { personnalisee: boolean; fond: string | null }) {
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const { formulaire, choisir, jetons, secours, envoiEnCours, pct } = useChangementImage();
  const zone = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const formFond = useRef<HTMLFormElement>(null);
  const champFond = useRef<HTMLInputElement>(null);
  const libre = useRef<HTMLInputElement>(null);
  const id = useId();
  const occupe = enCours || envoiEnCours;
  const actuel = fond ?? "";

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

  const choisirFond = (v: string) => {
    if (!champFond.current) return;
    champFond.current.value = v;
    formFond.current?.requestSubmit();
  };

  // La couleur libre ne part qu’une fois le sélecteur du navigateur refermé
  useEffect(() => {
    const el = libre.current;
    if (!el) return;
    const fini = () => choisirFond(el.value);
    el.addEventListener("change", fini);
    return () => el.removeEventListener("change", fini);
  });

  return (
    <div ref={zone}>
      <button
        ref={bouton}
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-controls={id}
        aria-busy={occupe}
        title="Modifier le logo"
        className={`absolute -right-3 -bottom-3 size-8 rounded-full border grid place-items-center shadow-[var(--shadow)] cursor-pointer transition-colors before:absolute before:-inset-1.5 before:content-[''] ${
          ouvert ? "border-navy bg-navy text-white" : "border-line bg-white text-ink hover:border-accent hover:text-accent"
        } ${occupe ? "pointer-events-none" : ""}`}
      >
        {occupe ? <LoaderCircle size={15} className="animate-spin" aria-hidden /> : <Pencil size={14} aria-hidden />}
        <span className="sr-only">Modifier le logo{pct !== null && envoiEnCours ? ` (${pct} %)` : ""}</span>
      </button>

      <div
        id={id}
        role="group"
        aria-label="Modifier le logo"
        className={`${ouvert ? "flex" : "hidden"} anim-echelle origin-top-left absolute left-0 top-full z-30 mt-4 w-[264px] max-w-[calc(100vw-3rem)] flex-col rounded-[var(--radius-m)] border border-line bg-surface p-1.5 text-left shadow-[0_18px_48px_-18px_rgba(15,29,44,0.45)]`}
      >
        <form
          ref={formulaire}
          action={changerImageChambre}
          onChange={(e) => {
            if (choisir(e)) setOuvert(false);
          }}
        >
          <Temoin dire={setEnCours} />
          <input type="hidden" name="champ" value="logo" />
          <JetonsEnvoyes name="logo" jetons={jetons} />
          {secours ? <FichierDeSecours name="logo" fichier={secours} /> : null}
          <label className={`${ENTREE} has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent`}>
            <ImagePlus size={15} aria-hidden /> Changer le logo
            <input type="file" accept="image/*" className="sr-only" data-champ="logo" />
          </label>
        </form>

        {personnalisee ? (
          <form action={retirerFondLogo} onSubmit={() => setOuvert(false)}>
            <Temoin dire={setEnCours} />
            <button type="submit" className={ENTREE}>
              <Eraser size={15} aria-hidden /> Supprimer l’arrière-plan
            </button>
          </form>
        ) : null}

        <form ref={formFond} action={changerFondLogo} onSubmit={() => setOuvert(false)}>
          <Temoin dire={setEnCours} />
          <input ref={champFond} type="hidden" name="logoFond" defaultValue={actuel} />
          <div id={`${id}-fond`} className="flex items-center gap-2.5 px-3 pt-2.5 text-[13.5px] font-medium text-ink">
            <Palette size={15} className="shrink-0 text-muted" aria-hidden /> Couleur de fond
          </div>
          <div role="group" aria-labelledby={`${id}-fond`} className="flex items-center gap-2 pb-2.5 pl-[37px] pr-3 pt-2.5">
            {TEINTES.map((t) => (
              <button
                key={t.nom}
                type="button"
                title={t.nom}
                aria-label={t.nom}
                aria-pressed={actuel === t.valeur}
                onClick={() => choisirFond(t.valeur)}
                className={`size-[26px] rounded-full border cursor-pointer ${actuel === t.valeur ? "border-transparent ring-2 ring-accent ring-offset-2" : "border-line"}`}
                style={{ backgroundColor: t.css }}
              />
            ))}
            <label
              title="Autre couleur"
              className="relative size-[26px] cursor-pointer overflow-hidden rounded-full border border-line has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
              style={{ background: "conic-gradient(#ef4444,#f59e0b,#22c55e,#3b82f6,#a855f7,#ef4444)" }}
            >
              <span className="sr-only">Autre couleur</span>
              <input ref={libre} type="color" defaultValue={fond ?? "#0f1d2c"} className="absolute inset-0 cursor-pointer opacity-0" />
            </label>
          </div>
        </form>

        {personnalisee ? (
          <form
            action={changerImageChambre}
            className="mt-1 border-t border-line pt-1"
            onSubmit={(e) => {
              if (window.confirm("Retirer le logo ? Le logo par défaut de la Chambre reprendra sa place.")) setOuvert(false);
              else e.preventDefault();
            }}
          >
            <Temoin dire={setEnCours} />
            <input type="hidden" name="champ" value="logo" />
            <input type="hidden" name="retirer-logo" value="1" />
            <button type="submit" className={`${ENTREE} text-bad! [&>svg]:text-bad!`}>
              <Trash2 size={15} aria-hidden /> Retirer le logo
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
