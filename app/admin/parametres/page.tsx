import { redirect } from "next/navigation";
import { Lock, Mail, Save, Send } from "lucide-react";
import { DomaineActif, DomaineExpediteur } from "@/components/admin/StatutExpediteur";
import { EnTeteAdmin, Panneau } from "@/components/admin/ui";
import { INPUT } from "@/components/champ-style";
import { Field, SubmitButton } from "@/components/form-bits";
import { Saillant } from "@/components/ui";
import { enregistrerAlertes, enregistrerExpediteur, envoyerTestExpediteur } from "@/lib/actions/parametres";
import { estAdministrateur } from "@/lib/autorisations";
import { domaineDe } from "@/lib/brevo-domaines";
import { etatDomaineChambre } from "@/lib/domaine-proprietaire";
import { adresseServeur } from "@/lib/courriel";
import { pageDeLAncienOnglet } from "@/lib/pages-reglages";
import { getParametres } from "@/lib/parametres";
import { getProfilChambreBrut } from "@/lib/profil-chambre";
import { completerProfil } from "@/lib/profil-chambre-defauts";
import { getCurrentUser } from "@/lib/session";
import { chambreCourante } from "@/lib/chambre-courante";
import { ChampsExpediteur } from "@/components/admin/ChampsExpediteur";
import { PiedReglages, Section } from "@/components/admin/reglages";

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
  const actif = etat?.etat === "valide" && locale ? domaine : domaineDe(adresseServeur());

  const verrou = !gere ? (
    <p className="m-0 flex items-center gap-2 text-[13px] text-muted"><Lock size={14} aria-hidden /> Réservé aux admins.</p>
  ) : null;

  return (
    <>
      <EnTeteAdmin surtitre="Paramètres" titre={<>Paramètres <Saillant>courriel</Saillant></>} />

      <div className="flex flex-col gap-4">
        <form action={enregistrerExpediteur}>
          <Panneau
            titre="Expéditeur"
            sousTitre="Le nom et l’adresse qui envoient les courriels de la plateforme"
            teinte="rouge"
            action={actif ? <DomaineActif domaine={actif} /> : null}
          >
            <fieldset disabled={!gere} className="m-0 p-0 border-0 min-w-0 flex flex-col gap-4">
              {verrou}
              <Section id="reglage-domaine" titre="Domaine d’envoi">
                <DomaineExpediteur domaine={domaine} etat={etat} gere={gere} titreId="reglage-domaine" />
              </Section>
              <Section id="reglage-identite" titre="Identité">
                <ChampsExpediteur
                  nom={brut?.expediteurNom ?? ""}
                  nomParDefaut={nomEntreprise}
                  domaine={domaine}
                  locale={locale}
                  valide={etat?.etat === "valide"}
                  adresseRepli={adresseServeur()}
                />
              </Section>
              {gere ? (
                <PiedReglages>
                  <button type="submit" formAction={envoyerTestExpediteur} className="btn-contour btn-contour-sm text-ink hover:bg-surface-2">
                    <Send size={14} /> M’envoyer un test
                  </button>
                  <SubmitButton pendingLabel="Enregistrement…"><Save size={15} /> Enregistrer</SubmitButton>
                </PiedReglages>
              ) : null}
            </fieldset>
          </Panneau>
        </form>

        <form action={enregistrerAlertes}>
          <Panneau titre="Alertes de l’équipe" sousTitre="L’adresse qui reçoit les nouvelles adhésions, les rendez-vous et les questions des visiteurs" teinte="bleu">
            <fieldset disabled={!gere} className="m-0 p-0 border-0 min-w-0 flex flex-col gap-4">
              {verrou}
              <Field label="Courriel de l’équipe">
                <span className="relative block sm:max-w-[420px]">
                  <Mail size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                  <input name="courrielEquipe" type="email" autoComplete="email" maxLength={200} defaultValue={brut?.courrielEquipe ?? ""} placeholder={reglages.courrielEquipe} className={`${INPUT} pl-9`} />
                </span>
              </Field>
              {gere ? (
                <PiedReglages>
                  <SubmitButton pendingLabel="Enregistrement…"><Save size={15} /> Enregistrer</SubmitButton>
                </PiedReglages>
              ) : null}
            </fieldset>
          </Panneau>
        </form>
      </div>
    </>
  );
}
