import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, RotateCcw, Save } from "lucide-react";
import { EnTeteAdmin, Panneau } from "@/components/admin/ui";
import { INPUT } from "@/components/champ-style";
import { Field, SubmitButton } from "@/components/form-bits";
import { NouvelleOffre } from "@/components/gm/NouvelleOffre";
import { Pill, Saillant } from "@/components/ui";
import { basculerOffre, deplacerOffre, enregistrerOffre } from "@/lib/actions/gm";
import { FONCTIONS } from "@/lib/fonctions-plateforme";
import { offresPlateforme } from "@/lib/gm";
import { lirePrixFonctions, offreGratuite } from "@/lib/plateforme";

export const metadata: Metadata = { title: "Offres" };

const nombre = (n: number) => String(n).replace(".", ",");
const DOLLARS = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const prix = (n: number) => DOLLARS.format(n);
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

const TEINTES = ["vert", "rouge", "bleu"] as const;
const FLECHE = "inline-flex w-9 h-9 items-center justify-center text-muted hover:text-ink hover:bg-surface-2 disabled:opacity-35 disabled:pointer-events-none";
const PASTILLE = "flex items-center gap-2.5 min-w-0 rounded-[var(--radius-s)] border border-line px-3 py-2.5 text-[13.5px] cursor-pointer transition-colors hover:border-line-champ has-[:checked]:border-accent/35 has-[:checked]:bg-accent-soft/60";
/** Trois colonnes au plus, 160 px au moins chacune */
const CHAMPS = "grid gap-3 grid-cols-[repeat(auto-fill,minmax(max(160px,calc((100%-24px)/3)),1fr))]";
const CASE = "size-4 shrink-0 accent-[var(--accent)] cursor-pointer";

function Section({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 pt-5 border-t border-line">
      <h3 className="m-0 text-[13.5px] font-semibold text-ink">{titre}</h3>
      {children}
    </section>
  );
}

/** Champ numérique avec son unité écrite dans le champ */
function Montant({ label, unite, ...champ }: { label: string; unite: string } & React.ComponentProps<"input">) {
  return (
    <Field label={label}>
      <span className="relative block">
        <input {...champ} className={`${INPUT} pr-[72px] tabular-nums`} />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[12.5px] text-faint">{unite}</span>
      </span>
    </Field>
  );
}

export default async function OffresGM() {
  const offres = await offresPlateforme();
  return (
    <>
      <EnTeteAdmin surtitre="Plateforme" titre={<>Les <Saillant>offres</Saillant></>} actions={<NouvelleOffre />} />

      <div className="grid gap-4 items-stretch grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
        {offres.map((o, i) => {
          const prixFonctions = lirePrixFonctions(o.prixFonctions);
          const gratuite = !o.surMesure && offreGratuite(o);
          const comptes = o.parUtilisateur > 0
            ? `+ ${prix(o.parUtilisateur)} par compte d’équipe au-delà de ${o.utilisateursOfferts}`
            : `${pluriel(o.utilisateursOfferts, "compte")} d’équipe inclus`;
          return (
            <div key={o.id} id={`offre-${o.id}`} className={`scroll-mt-6 ${o.surMesure ? "lg:col-span-2" : ""}`}>
              <form id={`ordre-${o.id}`} action={deplacerOffre}><input type="hidden" name="offreId" value={o.id} /></form>
              <form id={`etat-${o.id}`} action={basculerOffre}><input type="hidden" name="offreId" value={o.id} /></form>
              <form action={enregistrerOffre} className="h-full">
                <input type="hidden" name="offreId" value={o.id} />
                <Panneau
                  className="h-full flex flex-col"
                  corpsClassName="px-6 pb-6 flex-1 flex flex-col"
                  teinte={TEINTES[i % TEINTES.length]}
                  titre={<span className="inline-flex items-center gap-2.5 flex-wrap">{o.nom}{o.active ? null : <Pill>Désactivée</Pill>}</span>}
                  sousTitre={pluriel(o._count.chambres, "Chambre")}
                  action={
                    <div className="flex items-center gap-3">
                      <div className="inline-flex rounded-[var(--radius-s)] border border-line overflow-hidden divide-x divide-line">
                        <button type="submit" form={`ordre-${o.id}`} name="sens" value="haut" disabled={i === 0} aria-label={`Monter l’offre ${o.nom}`} className={FLECHE}>
                          <ArrowUp size={16} aria-hidden />
                        </button>
                        <button type="submit" form={`ordre-${o.id}`} name="sens" value="bas" disabled={i === offres.length - 1} aria-label={`Descendre l’offre ${o.nom}`} className={FLECHE}>
                          <ArrowDown size={16} aria-hidden />
                        </button>
                      </div>
                      <button
                        type="submit"
                        form={`etat-${o.id}`}
                        role="switch"
                        aria-checked={o.active}
                        aria-label={`Offre ${o.nom} proposée aux Chambres`}
                        className="group inline-flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 text-[13px] font-semibold text-ink hover:bg-surface-2"
                      >
                        <span className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${o.active ? "bg-success" : "bg-surface-3 ring-1 ring-inset ring-line-champ"}`}>
                          <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${o.active ? "left-[22px]" : "left-0.5"}`} />
                        </span>
                        Proposée
                      </button>
                    </div>
                  }
                >
                  <div className="flex items-baseline gap-2 flex-wrap">
                    {o.surMesure ? <span className="text-[13px] text-muted">À partir de</span> : null}
                    <span className="titre text-[30px] leading-none text-ink">{gratuite ? "Gratuite" : prix(o.forfait)}</span>
                    {gratuite ? null : <span className="text-[13px] text-muted">HT / mois</span>}
                  </div>
                  <p className="m-0 mt-2 mb-5 text-[13px] text-muted">
                    {o.surMesure ? "Fonctions au choix · " : ""}{comptes}{o.maxMembres != null ? ` · ${o.maxMembres} membres au plus` : ""}
                  </p>

                  <div className="flex flex-col gap-5">
                    <Field label="Nom">
                      <input name="nom" required maxLength={60} defaultValue={o.nom} className={INPUT} />
                    </Field>

                    <Section titre="Tarif">
                      <div className={CHAMPS}>
                        <Montant label={o.surMesure ? "Forfait de base" : "Forfait mensuel"} unite="$ / mois" name="forfait" inputMode="decimal" required defaultValue={nombre(o.forfait)} />
                        <Montant label="Par compte d’équipe" unite="$ / mois" name="parUtilisateur" inputMode="decimal" required defaultValue={nombre(o.parUtilisateur)} />
                        <Montant label="Comptes d’équipe offerts" unite="comptes" name="utilisateursOfferts" type="number" min={0} defaultValue={o.utilisateursOfferts} />
                      </div>
                    </Section>

                    <Section titre="Limites">
                      <div className={CHAMPS}>
                        <Montant label="Comptes d’équipe au plus" unite="comptes" name="maxUtilisateurs" type="number" min={0} defaultValue={o.maxUtilisateurs ?? ""} placeholder="Sans limite" />
                        <Montant label="Membres au plus" unite="membres" name="maxMembres" type="number" min={0} defaultValue={o.maxMembres ?? ""} placeholder="Sans limite" />
                      </div>
                    </Section>

                    <Section titre={o.surMesure ? "Fonctions au choix" : "Fonctions incluses"}>
                      {o.surMesure ? (
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                          {FONCTIONS.map((f) => (
                            <div key={f.cle} className={`${PASTILLE} cursor-default`}>
                              <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                                <input type="checkbox" name="fonctions" value={f.cle} defaultChecked={o.fonctions.includes(f.cle)} className={CASE} />
                                <span className="truncate">{f.libelle}</span>
                              </label>
                              <span className="relative w-[104px] shrink-0">
                                <input
                                  name={`prix_${f.cle}`}
                                  inputMode="decimal"
                                  aria-label={`Prix de ${f.libelle} ($ / mois)`}
                                  defaultValue={nombre(prixFonctions[f.cle] ?? 0)}
                                  className={`${INPUT} !py-1.5 pr-9 text-right tabular-nums`}
                                />
                                <span aria-hidden className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[12px] text-faint">$</span>
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {FONCTIONS.map((f) => (
                            <label key={f.cle} className={PASTILLE}>
                              <input type="checkbox" name="fonctions" value={f.cle} defaultChecked={o.fonctions.includes(f.cle)} className={CASE} />
                              <span className="truncate">{f.libelle}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </Section>
                  </div>

                  <div className="mt-auto pt-6 flex items-center justify-end gap-2.5">
                    <button type="reset" className="btn-contour btn-contour-sm text-ink hover:bg-surface-2">
                      <RotateCcw size={14} aria-hidden /> Rétablir
                    </button>
                    <SubmitButton sm pendingLabel="Enregistrement…"><Save size={15} /> Enregistrer</SubmitButton>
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
