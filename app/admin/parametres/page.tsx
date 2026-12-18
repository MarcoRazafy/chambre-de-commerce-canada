import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import Link from "next/link";
import { Check, Lock, Mail, Pencil, Save, Send } from "lucide-react";
import { DomaineExpediteur } from "@/components/admin/StatutExpediteur";
import { EnTeteAdmin } from "@/components/admin/ui";
import { INPUT } from "@/components/champ-style";
import { Field, SubmitButton } from "@/components/form-bits";
import { Card, Saillant } from "@/components/ui";
import { enregistrerAlertes, enregistrerExpediteur, envoyerTestExpediteur } from "@/lib/actions/parametres";
import { estAdministrateur } from "@/lib/autorisations";
import { etatDomaineChambre } from "@/lib/domaine-proprietaire";
import { adresseServeur } from "@/lib/courriel";
import { PAGE_COURRIEL_BILLET, pageDeLAncienOnglet } from "@/lib/pages-reglages";
import { getParametres } from "@/lib/parametres";
import { getProfilChambreBrut } from "@/lib/profil-chambre";
import { completerProfil } from "@/lib/profil-chambre-defauts";
import { getCurrentUser } from "@/lib/session";
import { chambreCourante } from "@/lib/chambre-courante";
import { ChampsExpediteur } from "@/components/admin/ChampsExpediteur";

/** Une étape du réglage de l’expéditeur : sa pastille (numéro, ou coche une fois faite), son titre, ses champs */
function Etape({ rang, id, titre, faite = false, derniere = false, children }: { rang: number; id: string; titre: string; faite?: boolean; derniere?: boolean; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[30px_minmax(0,1fr)] gap-x-3 px-4 sm:gap-x-4 sm:px-6">
      <div className="flex flex-col items-center" aria-hidden>
        <span className={`mt-5 grid size-[30px] shrink-0 place-items-center rounded-full text-[13px] font-bold text-white ${faite ? "bg-success" : "bg-navy"}`}>
          {faite ? <Check size={15} strokeWidth={2.8} /> : rang}
        </span>
        {derniere ? null : <span className="mt-1.5 w-0.5 flex-1 bg-line" />}
      </div>
      <section aria-labelledby={id} className={`flex min-w-0 flex-col gap-3 py-[22px] ${rang > 1 ? "border-t border-line" : ""}`}>
        <h2 id={id} className="m-0 text-[15px]">
          {titre}
          {faite ? <span className="sr-only"> (fait)</span> : null}
        </h2>
        {children}
      </section>
    </li>
  );
}

export default async function ParametresCourriel({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ailleurs = pageDeLAncienOnglet(await searchParams);
  if (ailleurs) redirect(ailleurs);
  const [moi, brut, reglages] = await Promise.all([getCurrentUser("admin"), getProfilChambreBrut(), getParametres()]);
  const gere = estAdministrateur(moi);
  const nomEntreprise = completerProfil(brut).nom;

  const domaine = brut?.expediteurDomaine ?? "";
  const etat = domaine ? await etatDomaineChambre(await chambreCourante(), domaine) : null;
  const adresse = brut?.expediteurEmail ?? "";
  const locale = domaine && adresse.endsWith(`@${domaine}`) ? adresse.slice(0, -domaine.length - 1) : "";
  const valide = etat?.etat === "valide";

  const verrou = !gere ? (
    <p className="m-0 flex items-center gap-2 text-[13px] text-muted"><Lock size={14} aria-hidden /> Réservé aux admins.</p>
  ) : null;

  return (
    <>
      <EnTeteAdmin surtitre="Paramètres" titre={<>Paramètres <Saillant>courriel</Saillant></>} />

      <div className="flex flex-col gap-4">
        <form action={enregistrerExpediteur}>
          <Card className="overflow-hidden border-t-[3px] border-t-navy p-0">
            <fieldset disabled={!gere} className="m-0 min-w-0 border-0 p-0">
              {verrou ? <div className="px-4 pt-4 sm:px-6">{verrou}</div> : null}
              <ol className="m-0 list-none p-0" aria-label="Expéditeur des courriels de la plateforme">
                <Etape rang={1} id="reglage-domaine" titre="Domaine d’envoi" faite={valide}>
                  <DomaineExpediteur domaine={domaine} etat={etat} gere={gere} titreId="reglage-domaine" />
                </Etape>
                <Etape rang={2} id="reglage-identite" titre="Identité" derniere={!gere}>
                  <ChampsExpediteur
                    nom={brut?.expediteurNom ?? ""}
                    nomParDefaut={nomEntreprise}
                    domaine={domaine}
                    locale={locale}
                    valide={valide}
                    adresseRepli={adresseServeur()}
                  />
                </Etape>
                {gere ? (
                  <Etape rang={3} id="reglage-essai" titre="Essai" derniere>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <button type="submit" formAction={envoyerTestExpediteur} className="btn-contour btn-contour-sm text-ink hover:bg-surface-2">
                        <Send size={14} aria-hidden /> M’envoyer un test
                      </button>
                      <span className="text-[13px] text-muted">Un courriel part vers votre adresse.</span>
                    </div>
                  </Etape>
                ) : null}
              </ol>
              {gere ? (
                <div className="flex justify-end border-t border-line bg-surface-2/70 px-4 py-3 sm:px-6">
                  <SubmitButton pendingLabel="Enregistrement…"><Save size={15} aria-hidden /> Enregistrer</SubmitButton>
                </div>
              ) : null}
            </fieldset>
          </Card>
        </form>

        <form action={enregistrerAlertes}>
          <Card className="p-0">
            <fieldset disabled={!gere} className="m-0 min-w-0 border-0 p-0">
              <div className="flex flex-wrap items-end gap-x-6 gap-y-3.5 px-4 py-4 sm:px-6">
                <div className="min-w-[240px] flex-1">
                  <h2 className="m-0 text-[16px]">Alertes de l’équipe</h2>
                  <p className="m-0 mt-0.5 text-[13px] text-muted">L’adresse qui reçoit les nouvelles adhésions, les rendez-vous et les questions des visiteurs</p>
                  {verrou ? <div className="mt-2">{verrou}</div> : null}
                </div>
                <div className="w-full sm:w-[340px]">
                  <Field label="Courriel de l’équipe">
                    <span className="relative block">
                      <Mail size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                      <input name="courrielEquipe" type="email" autoComplete="email" maxLength={200} defaultValue={brut?.courrielEquipe ?? ""} placeholder={reglages.courrielEquipe} className={`${INPUT} pl-9`} />
                    </span>
                  </Field>
                </div>
                {gere ? <SubmitButton pendingLabel="Enregistrement…"><Save size={15} aria-hidden /> Enregistrer</SubmitButton> : null}
              </div>
            </fieldset>
          </Card>
        </form>

        {gere ? (
          <Card className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
            <div className="min-w-[240px] flex-1">
              <h2 className="m-0 text-[16px]">Confirmation d’inscription à l’événement</h2>
              <p className="m-0 mt-0.5 text-[13px] text-muted">Envoyé avec le QR code à chaque inscription à un événement · {brut?.billetContenu ? "votre version" : "texte d’origine"}</p>
            </div>
            <Link href={PAGE_COURRIEL_BILLET} className="btn-contour btn-contour-sm text-ink no-underline"><Pencil size={14} aria-hidden /> Personnaliser</Link>
          </Card>
        ) : null}
      </div>
    </>
  );
}
