import type { Metadata } from "next";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Save } from "lucide-react";
import { EnTeteAdmin, Panneau } from "@/components/admin/ui";
import { INPUT } from "@/components/champ-style";
import { Field, SubmitButton } from "@/components/form-bits";
import { Pill, Saillant } from "@/components/ui";
import { ajouterOffre, basculerOffre, deplacerOffre, enregistrerOffre } from "@/lib/actions/gm";
import { FONCTIONS } from "@/lib/fonctions-plateforme";
import { offresPlateforme } from "@/lib/gm";
import { lirePrixFonctions } from "@/lib/plateforme";

export const metadata: Metadata = { title: "Offres" };

const nombre = (n: number) => String(n).replace(".", ",");

const TEINTES = ["vert", "rouge", "bleu"] as const;

const ICONE = "inline-flex w-8 h-8 rounded-lg items-center justify-center text-faint hover:text-ink hover:bg-surface-2 disabled:opacity-35 disabled:pointer-events-none";

export default async function OffresGM() {
  const offres = await offresPlateforme();
  return (
    <>
      <EnTeteAdmin
        surtitre="Plateforme"
        titre={<>Les <Saillant>offres</Saillant></>}
        actions={
          <form action={ajouterOffre} className="flex items-center gap-2">
            <input name="nom" required maxLength={60} aria-label="Nom de la nouvelle offre" placeholder="Nom de l’offre" className={`${INPUT} !w-[180px]`} />
            <SubmitButton sm pendingLabel="Ajout…"><Plus size={15} /> Ajouter</SubmitButton>
          </form>
        }
      />
      <div className="grid gap-4 items-start grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
        {offres.map((o, i) => {
          const prix = lirePrixFonctions(o.prixFonctions);
          return (
          <div key={o.id} id={`offre-${o.id}`} className={`scroll-mt-6 ${o.surMesure ? "lg:col-span-2" : ""}`}>
          <form id={`ordre-${o.id}`} action={deplacerOffre}><input type="hidden" name="offreId" value={o.id} /></form>
          <form id={`etat-${o.id}`} action={basculerOffre}><input type="hidden" name="offreId" value={o.id} /></form>
          <form action={enregistrerOffre}>
            <input type="hidden" name="offreId" value={o.id} />
            <Panneau
              titre={<span className="inline-flex items-center gap-2.5 flex-wrap">{o.nom}{o.active ? null : <Pill>Désactivée</Pill>}</span>}
              sousTitre={`${o._count.chambres} Chambre${o._count.chambres > 1 ? "s" : ""}`}
              teinte={TEINTES[i % TEINTES.length]}
              action={
                <div className="flex items-center gap-1">
                  <button type="submit" form={`ordre-${o.id}`} name="sens" value="haut" disabled={i === 0} aria-label={`Monter l’offre ${o.nom}`} className={ICONE}>
                    <ArrowUp size={16} aria-hidden />
                  </button>
                  <button type="submit" form={`ordre-${o.id}`} name="sens" value="bas" disabled={i === offres.length - 1} aria-label={`Descendre l’offre ${o.nom}`} className={ICONE}>
                    <ArrowDown size={16} aria-hidden />
                  </button>
                  <button type="submit" form={`etat-${o.id}`} className="btn-contour btn-contour-sm text-ink hover:bg-surface-2 ml-1">
                    {o.active ? <><EyeOff size={14} aria-hidden /> Désactiver</> : <><Eye size={14} aria-hidden /> Activer</>}
                  </button>
                </div>
              }
            >
              <div className="flex flex-col gap-4">
                <Field label="Nom">
                  <input name="nom" required maxLength={60} defaultValue={o.nom} className={INPUT} />
                </Field>
                <div className="grid gap-x-3 gap-y-4 grid-cols-2 items-end">
                  <Field label={o.surMesure ? "Forfait de base ($/mois)" : "Forfait mensuel ($)"}>
                    <input name="forfait" inputMode="decimal" required defaultValue={nombre(o.forfait)} className={INPUT} />
                  </Field>
                  <Field label="Par compte d’équipe ($/mois)">
                    <input name="parUtilisateur" inputMode="decimal" required defaultValue={nombre(o.parUtilisateur)} className={INPUT} />
                  </Field>
                  <Field label="Comptes d’équipe offerts">
                    <input name="utilisateursOfferts" type="number" min={0} defaultValue={o.utilisateursOfferts} className={INPUT} />
                  </Field>
                  <Field label="Comptes d’équipe au plus">
                    <input name="maxUtilisateurs" type="number" min={0} defaultValue={o.maxUtilisateurs ?? ""} placeholder="Sans limite" className={INPUT} />
                  </Field>
                  <Field label="Membres au plus">
                    <input name="maxMembres" type="number" min={0} defaultValue={o.maxMembres ?? ""} placeholder="Sans limite" className={INPUT} />
                  </Field>
                </div>
                <fieldset className="m-0 p-0 border-0 min-w-0">
                  <legend className="block text-[12.3px] font-semibold text-muted mb-2">{o.surMesure ? "Fonctions au choix ($/mois chacune)" : "Fonctions incluses"}</legend>
                  {o.surMesure ? (
                    <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2 xl:grid-cols-3">
                      {FONCTIONS.map((f) => (
                        <div key={f.cle} className="flex items-center gap-2.5 text-[13.5px]">
                          <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                            <input type="checkbox" name="fonctions" value={f.cle} defaultChecked={o.fonctions.includes(f.cle)} className="size-4 accent-[var(--accent)]" />
                            <span className="truncate">{f.libelle}</span>
                          </label>
                          <div className="w-[96px] shrink-0">
                            <input
                              name={`prix_${f.cle}`}
                              inputMode="decimal"
                              aria-label={`Prix de ${f.libelle} ($/mois)`}
                              defaultValue={nombre(prix[f.cle] ?? 0)}
                              className={`${INPUT} text-right tabular-nums`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {FONCTIONS.map((f) => (
                        <label key={f.cle} className="flex items-center gap-2.5 text-[13.5px] cursor-pointer">
                          <input type="checkbox" name="fonctions" value={f.cle} defaultChecked={o.fonctions.includes(f.cle)} className="size-4 accent-[var(--accent)]" />
                          {f.libelle}
                        </label>
                      ))}
                    </div>
                  )}
                </fieldset>
                <div className="flex justify-end pt-1">
                  <SubmitButton pendingLabel="Enregistrement…"><Save size={15} /> Enregistrer</SubmitButton>
                </div>
              </div>
            </Panneau>
          </form>
          </div>
          );
        })}
      </div>
    </>
  );
}
