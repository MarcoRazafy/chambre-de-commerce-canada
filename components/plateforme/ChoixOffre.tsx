"use client";

import { useState } from "react";
import { ChoixCarte } from "@/components/public/ChoixCarte";
import { ComposeurOffre } from "@/components/plateforme/ComposeurOffre";
import { fmtDollars, prixPeriode, type Duree } from "@/lib/plateforme";
import type { OffrePublique } from "@/lib/plateforme-site";

export function ChoixOffre({ offres, choisie, fonctions, duree }: { offres: OffrePublique[]; choisie?: string; fonctions: string[]; duree: Duree }) {
  const [offre, setOffre] = useState(choisie);
  const choix = offres.find((o) => o.id === offre);
  const surMesure = choix?.surMesure && choix.options.length ? choix : undefined;
  const prix = (mois: number) => (choix && !choix.surMesure ? fmtDollars(prixPeriode(choix.base, mois)) : undefined);

  return (
    <fieldset className="m-0 p-0 border-0 min-w-0">
      <legend className="block text-[13px] font-semibold text-ink mb-2">Offre</legend>
      <div
        className="grid gap-3 sm:grid-cols-2"
        onChange={(e) => {
          const t = e.target as HTMLInputElement;
          if (t.name === "offre") setOffre(t.value);
        }}
      >
        {offres.map((o) => (
          <div key={o.id} className={o.surMesure ? "sm:col-span-2 grid" : "grid"}>
            <ChoixCarte name="offre" value={o.id} requis defaultChecked={o.id === choisie} titre={o.nom} detail={o.detail} prix={o.prix} periode={o.periode} />
          </div>
        ))}
      </div>
      {surMesure ? (
        <div className="mt-4">
          <ComposeurOffre
            mode="champ"
            offre={{ id: surMesure.id, nom: surMesure.nom, base: surMesure.base, parUtilisateur: surMesure.parUtilisateur, offerts: surMesure.offerts, options: surMesure.options }}
            initiales={fonctions}
          />
        </div>
      ) : null}
      {choix && !choix.gratuite ? (
        <fieldset className="mt-5 m-0 p-0 border-0 min-w-0">
          <legend className="block text-[13px] font-semibold text-ink mb-2">Durée de l’abonnement</legend>
          <div className="grid gap-3 grid-cols-2">
            <ChoixCarte name="duree" value="12" requis defaultChecked={duree === 12} titre="À l’année" prix={prix(12)} periode="" />
            <ChoixCarte name="duree" value="3" requis defaultChecked={duree === 3} titre="Tous les 3 mois" prix={prix(3)} periode="" />
          </div>
        </fieldset>
      ) : null}
    </fieldset>
  );
}
