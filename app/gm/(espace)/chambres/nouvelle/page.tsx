import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { EnTeteAdmin, Panneau } from "@/components/admin/ui";
import { INPUT } from "@/components/champ-style";
import { Field, SubmitButton } from "@/components/form-bits";
import { creerChambreGM } from "@/lib/actions/gm";
import { FONCTIONS } from "@/lib/fonctions-plateforme";
import { offresPlateforme } from "@/lib/gm";

export const metadata: Metadata = { title: "Nouvelle Chambre" };

export default async function NouvelleChambreGM({
  searchParams,
}: {
  searchParams: Promise<{ nomChambre?: string; prenom?: string; nom?: string; email?: string; offreId?: string; duree?: string }>;
}) {
  const saisie = await searchParams;
  const offres = (await offresPlateforme()).filter((o) => o.active);
  const surMesure = offres.filter((o) => o.surMesure).map((o) => o.nom);

  return (
    <>
      <EnTeteAdmin
        surtitre="Chambres"
        titre="Nouvelle Chambre"
        actions={
          <Link href="/gm/chambres" className="btn-contour btn-contour-sm text-ink hover:bg-surface-2 no-underline">
            <ArrowLeft size={14} aria-hidden /> Les Chambres
          </Link>
        }
      />

      <form action={creerChambreGM} className="flex flex-col gap-4 max-w-[760px]">
        <Panneau titre="La Chambre" teinte="rouge">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom">
              <input name="nomChambre" required maxLength={120} defaultValue={saisie.nomChambre ?? ""} className={INPUT} />
            </Field>
            <Field label="Offre">
              <select name="offreId" required defaultValue={saisie.offreId ?? offres[0]?.id} className={INPUT}>
                {offres.map((o) => (
                  <option key={o.id} value={o.id}>{o.nom}</option>
                ))}
              </select>
            </Field>
            <Field label="Durée">
              <select name="duree" defaultValue={saisie.duree === "3" ? "3" : "12"} className={INPUT}>
                <option value="12">À l’année</option>
                <option value="3">Tous les 3 mois</option>
              </select>
            </Field>
          </div>
          {surMesure.length ? (
            <fieldset className="mt-5 m-0 p-0 border-0 min-w-0">
              <legend className="text-[12.3px] font-semibold text-muted mb-2">Fonctions · offre {surMesure.join(", ")}</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2.5">
                {FONCTIONS.map((f) => (
                  <label key={f.cle} className="inline-flex items-center gap-2 text-[13.5px] cursor-pointer">
                    <input type="checkbox" name="fonctions" value={f.cle} className="w-4 h-4 accent-[var(--accent)] cursor-pointer" />
                    {f.libelle}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
        </Panneau>

        <Panneau titre="Responsable de l’espace" teinte="bleu">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prénom">
              <input name="prenom" required maxLength={60} autoComplete="off" defaultValue={saisie.prenom ?? ""} className={INPUT} />
            </Field>
            <Field label="Nom">
              <input name="nom" required maxLength={60} autoComplete="off" defaultValue={saisie.nom ?? ""} className={INPUT} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Courriel">
                <input name="email" type="email" required maxLength={200} autoComplete="off" defaultValue={saisie.email ?? ""} className={INPUT} />
              </Field>
            </div>
          </div>
          <label className="mt-4 flex items-center gap-2.5 text-[13.5px] cursor-pointer w-fit">
            <input type="checkbox" name="inviter" value="1" defaultChecked className="w-4 h-4 accent-[var(--accent)] cursor-pointer" />
            Envoyer l’invitation par courriel
          </label>
        </Panneau>

        <div className="flex justify-end">
          <SubmitButton pendingLabel="Création…"><Plus size={15} /> Créer la Chambre</SubmitButton>
        </div>
      </form>
    </>
  );
}
