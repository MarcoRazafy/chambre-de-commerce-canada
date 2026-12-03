"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, Paperclip, Sparkles } from "lucide-react";
import { Card } from "@/components/ui";
import { FormulaireEvenement } from "@/components/forms/FormulaireEvenement";
import { preparerEvenementIA } from "@/lib/actions/ia-evenement";
import type { CouleursPage } from "@/lib/couleurs-evenement";
import type { BrouillonEvenement } from "@/lib/ia-evenement-base";

export function CreationEvenement({
  iaActive,
  tousTags,
  couleursChambre,
}: {
  iaActive: boolean;
  tousTags: string[];
  couleursChambre: CouleursPage;
}) {
  const [brouillon, setBrouillon] = useState<BrouillonEvenement | undefined>();
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState<{ ton: "ok" | "erreur"; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();

  const preparer = (formData: FormData) =>
    demarrer(async () => {
      setMessage(null);
      const r = await preparerEvenementIA(formData);
      if (!r.ok) {
        setMessage({ ton: "erreur", texte: r.erreur });
        return;
      }
      setBrouillon(r.brouillon);
      setVersion((v) => v + 1);
      setMessage({
        ton: "ok",
        texte: r.brouillon.manques.length
          ? `Formulaire rempli. À vérifier : ${r.brouillon.manques.join(" · ")}.`
          : "Formulaire rempli. Relisez-le, ajoutez une photo, puis publiez.",
      });
    });

  return (
    <>
      <Card className="p-6 mb-4">
        <h2 className="m-0 text-[17px] inline-flex items-center gap-2">
          <Sparkles size={17} className="text-accent" aria-hidden /> Préparer avec l’IA
        </h2>
        <form action={preparer} className="mt-3 flex flex-col gap-3">
          <textarea
            name="demande"
            rows={3}
            maxLength={4000}
            disabled={!iaActive || enCours}
            placeholder="Ex. Afterwork networking vendredi 20 février à 18 h au Radisson, 80 places, gratuit pour les membres, 25 $ pour le public."
            className="w-full rounded-[var(--radius-s)] border border-line bg-surface text-ink px-3 py-2.5 text-[13.5px] leading-relaxed outline-none focus:border-accent resize-y disabled:opacity-60"
          />
          <div className="flex items-center gap-3 flex-wrap">
            <label className={`inline-flex items-center gap-2 text-[13px] font-semibold text-muted ${iaActive ? "cursor-pointer hover:text-ink" : "opacity-60"}`}>
              <Paperclip size={15} aria-hidden /> Joindre une affiche ou un PDF
              <input type="file" name="fichier" accept="image/png,image/jpeg,image/webp,application/pdf" disabled={!iaActive || enCours} className="sr-only" />
            </label>
            <button type="submit" disabled={!iaActive || enCours} className="btn-action btn-action-sm ml-auto disabled:opacity-60">
              {enCours ? <LoaderCircle size={14} className="animate-spin" /> : <Sparkles size={14} />} {enCours ? "Préparation…" : "Remplir le formulaire"}
            </button>
          </div>
          {!iaActive ? (
            <p className="m-0 text-[12.5px] text-muted">L’IA n’est pas encore branchée.</p>
          ) : message ? (
            <p role="status" className={`m-0 text-[13px] ${message.ton === "ok" ? "text-success-strong" : "text-bad"}`}>{message.texte}</p>
          ) : null}
        </form>
      </Card>
      <FormulaireEvenement key={version} brouillon={brouillon} tousTags={tousTags} couleursChambre={couleursChambre} />
    </>
  );
}
