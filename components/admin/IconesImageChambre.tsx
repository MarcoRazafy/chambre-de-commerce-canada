"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { JetonsEnvoyes, pourcentage, useEnvois } from "@/components/EnvoisSuivis";
import { changerImageChambre } from "@/lib/actions/profil-chambre";

const ICONE =
  "w-8 h-8 rounded-full border border-line bg-white/95 text-ink grid place-items-center shadow-[var(--shadow)] cursor-pointer transition-colors hover:text-accent hover:border-accent focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-80";

function Attente({ pct }: { pct: number | null }) {
  return (
    <span className="relative grid place-items-center">
      <LoaderCircle size={15} className="animate-spin" />
      {pct !== null ? <span className="sr-only">{pct} %</span> : null}
    </span>
  );
}

function Changer({ champ, libelle, envoiEnCours, pct }: { champ: string; libelle: string; envoiEnCours: boolean; pct: number | null }) {
  const { pending } = useFormStatus();
  const occupe = pending || envoiEnCours;
  return (
    <label className={`${ICONE} ${occupe ? "pointer-events-none" : ""}`} title={libelle} aria-busy={occupe}>
      {occupe ? <Attente pct={pct} /> : <ImagePlus size={15} />}
      <span className="sr-only">{libelle}</span>
      <input type="file" accept="image/*" className="sr-only" data-champ={champ} disabled={occupe} />
    </label>
  );
}

function Retirer({ libelle }: { libelle: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={ICONE} title={libelle} disabled={pending}>
      {pending ? <Attente pct={null} /> : <Trash2 size={14} />}
      <span className="sr-only">{libelle}</span>
    </button>
  );
}

/** Envoi d’une image de la Chambre : le fichier choisi part aussitôt, puis le formulaire s’enregistre tout seul */
export function useChangementImage() {
  const [fichiers, setFichiers] = useState<File[]>([]);
  const { etats, jetons } = useEnvois(fichiers);
  const envoi = etats[0];
  const formulaire = useRef<HTMLFormElement>(null);
  const parti = useRef<File | null>(null);

  useEffect(() => {
    const f = fichiers[0];
    if (!f || parti.current === f) return;
    if (jetons || envoi?.erreur) {
      parti.current = f;
      formulaire.current?.requestSubmit();
    }
  }, [fichiers, jetons, envoi?.erreur]);

  /** À brancher sur le `onChange` du formulaire ; répond vrai quand un fichier vient d’être choisi */
  const choisir = (e: FormEvent<HTMLFormElement>) => {
    const cible = e.target;
    if (!(cible instanceof HTMLInputElement) || cible.type !== "file") return false;
    const f = cible.files?.[0];
    if (!f) return false;
    parti.current = null;
    setFichiers([f]);
    return true;
  };

  return {
    formulaire,
    choisir,
    jetons,
    secours: envoi?.erreur && fichiers[0] ? fichiers[0] : null,
    envoiEnCours: Boolean(fichiers.length && !jetons && !envoi?.erreur),
    pct: envoi ? pourcentage(envoi) : null,
  };
}

export function IconesImageChambre({
  champ,
  personnalisee,
  className = "",
}: {
  champ: "logo" | "couverture";
  personnalisee: boolean;
  className?: string;
}) {
  const { formulaire, choisir, jetons, secours, envoiEnCours, pct } = useChangementImage();
  const nom = champ === "logo" ? "le logo" : "la couverture";

  return (
    <div className={`flex gap-1.5 ${className}`}>
      <form ref={formulaire} action={changerImageChambre} onChange={choisir}>
        <input type="hidden" name="champ" value={champ} />
        <JetonsEnvoyes name={champ} jetons={jetons} />
        {secours ? <FichierDeSecours name={champ} fichier={secours} /> : null}
        <Changer champ={champ} libelle={`Changer ${nom}`} envoiEnCours={envoiEnCours} pct={pct} />
      </form>
      {personnalisee ? (
        <form
          action={changerImageChambre}
          onSubmit={(e) => {
            if (!window.confirm(`Retirer ${nom} ? ${champ === "logo" ? "Le logo par défaut de la Chambre" : "Le dégradé aux couleurs de la Chambre"} reprendra sa place.`)) e.preventDefault();
          }}
        >
          <input type="hidden" name="champ" value={champ} />
          <input type="hidden" name={`retirer-${champ}`} value="1" />
          <Retirer libelle={`Retirer ${nom}`} />
        </form>
      ) : null}
    </div>
  );
}

export function FichierDeSecours({ name, fichier }: { name: string; fichier: File }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const dt = new DataTransfer();
    dt.items.add(fichier);
    ref.current.files = dt.files;
  }, [fichier]);
  return <input ref={ref} type="file" name={name} className="hidden" tabIndex={-1} aria-hidden />;
}
