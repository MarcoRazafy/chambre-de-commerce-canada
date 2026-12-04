import { redirect } from "next/navigation";
import { Lock, Save, Send } from "lucide-react";
import { DomaineActif, DomaineExpediteur } from "@/components/admin/StatutExpediteur";
import { EnTeteAdmin, Onglets, Panneau } from "@/components/admin/ui";
import { INPUT } from "@/components/champ-style";
import { Field, SubmitButton } from "@/components/form-bits";
import { Saillant } from "@/components/ui";
import {
  enregistrerAlertes,
  enregistrerDelais,
  enregistrerExpediteur,
  enregistrerCouleurs,
  enregistrerReseaux,
  envoyerTestExpediteur,
} from "@/lib/actions/parametres";
import { estAdministrateur } from "@/lib/autorisations";
import { domaineDe } from "@/lib/brevo-domaines";
import { etatDomaineChambre } from "@/lib/domaine-proprietaire";
import { adresseServeur } from "@/lib/courriel";
import type { Reseau } from "@/lib/lettre-blocs";
import { getParametres } from "@/lib/parametres";
import { getProfilChambreBrut } from "@/lib/profil-chambre";
import { completerProfil } from "@/lib/profil-chambre-defauts";
import { getCurrentUser } from "@/lib/session";
import { chambreCourante } from "@/lib/chambre-courante";
import { prisma } from "@/lib/db";
import { lienInscriptionStripe, majCompteStripe } from "@/lib/encaissement-stripe";
import { redirectWithFlash } from "@/lib/flash";
import { urlPublique } from "@/lib/courriel";
import { stripeConfigure } from "@/lib/stripe";
import { ReglageCouleurs } from "@/components/admin/ReglageCouleurs";
import { PasserelleStripe } from "@/components/admin/PasserelleStripe";
import { PasserellePaypal } from "@/components/admin/PasserellePaypal";
import { getDelais } from "@/lib/delais-chambre";
import { DELAI_MAX } from "@/lib/delais";

const ONGLETS = [
  { cle: "courriels", libelle: "Courriels" },
  { cle: "couleurs", libelle: "Thème" },
  { cle: "reseaux", libelle: "Réseaux sociaux" },
  { cle: "cotisations", libelle: "Cotisations" },
  { cle: "paiements", libelle: "Paiements en ligne" },
] as const;

const RESEAUX_LIBELLES: { cle: Reseau; libelle: string; exemple: string }[] = [
  { cle: "facebook", libelle: "Facebook", exemple: "facebook.com/votre-page" },
  { cle: "linkedin", libelle: "LinkedIn", exemple: "linkedin.com/company/votre-entreprise" },
  { cle: "instagram", libelle: "Instagram", exemple: "instagram.com/votre-compte" },
  { cle: "youtube", libelle: "YouTube", exemple: "youtube.com/@votre-chaine" },
  { cle: "tiktok", libelle: "TikTok", exemple: "tiktok.com/@votre-compte" },
];

export default async function Parametres({ searchParams }: { searchParams: Promise<{ onglet?: string; stripe?: string }> }) {
  const sp = await searchParams;
  if (sp.onglet === "formules") redirect("/admin/entreprise#formules");
  const onglets = ONGLETS;
  const onglet = onglets.find((o) => o.cle === sp.onglet)?.cle ?? "courriels";
  const [moi, brut, reglages, delais] = await Promise.all([getCurrentUser("admin"), getProfilChambreBrut(), getParametres(), getDelais()]);
  const gere = estAdministrateur(moi);

  const compte = onglet === "paiements"
    ? await prisma.chambre.findFirst({ select: { stripeCompteId: true, stripeCompteActif: true, stripeComptePays: true } })
    : null;
  const paypal = onglet === "paiements" ? ((await prisma.coordonneesPaiement.findFirst({ select: { paypal: true } }))?.paypal ?? "") : "";
  if (onglet === "paiements" && sp.stripe) {
    const ici = "/admin/parametres?onglet=paiements";
    if (sp.stripe === "reprendre" && gere) redirect(await lienInscriptionStripe(await chambreCourante(), await urlPublique(ici)));
    if (compte?.stripeCompteId) {
      const actif = await majCompteStripe(compte.stripeCompteId);
      redirectWithFlash(ici, actif ? "Compte Stripe connecté" : "Inscription chez Stripe à terminer");
    }
  }
  const nomEntreprise = completerProfil(brut).nom;

  const domaine = brut?.expediteurDomaine ?? "";
  const etat = onglet === "courriels" && domaine ? await etatDomaineChambre(await chambreCourante(), domaine) : null;
  const adresse = brut?.expediteurEmail ?? "";
  const locale = domaine && adresse.endsWith(`@${domaine}`) ? adresse.slice(0, -domaine.length - 1) : "";
  const actif = etat?.etat === "valide" && locale ? domaine : domaineDe(adresseServeur());

  const verrou = !gere ? (
    <p className="m-0 flex items-center gap-2 text-[13px] text-muted"><Lock size={14} aria-hidden /> Réservé aux admins.</p>
  ) : null;
  const enregistrer = gere ? (
    <div className="flex justify-end pt-1">
      <SubmitButton pendingLabel="Enregistrement…"><Save size={15} /> Enregistrer</SubmitButton>
    </div>
  ) : null;

  return (
    <>
      <EnTeteAdmin surtitre="Administration" titre={<Saillant>Paramètres</Saillant>} />

      <Onglets actif={onglet} onglets={onglets.map((o) => ({ cle: o.cle, libelle: o.libelle, href: `/admin/parametres?onglet=${o.cle}` }))} />

      {onglet === "courriels" ? (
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
                <DomaineExpediteur domaine={domaine} etat={etat} gere={gere} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nom de l’expéditeur">
                    <input name="expediteurNom" maxLength={100} defaultValue={brut?.expediteurNom ?? ""} placeholder={nomEntreprise} className={INPUT} />
                  </Field>
                  {domaine ? (
                    <Field label="Adresse d’expédition">
                      <div className="flex min-w-0">
                        <input
                          name="expediteurLocale"
                          maxLength={254}
                          autoCapitalize="none"
                          autoComplete="off"
                          spellCheck={false}
                          defaultValue={locale}
                          placeholder="contact"
                          className={`${INPUT} min-w-0 flex-1 rounded-r-none`}
                        />
                        <span className="flex items-center min-w-0 max-w-[60%] border border-l-0 border-line-champ bg-surface-2 rounded-r-[var(--radius-s)] px-3 text-[13.6px] text-muted">
                          <span className="truncate">@{domaine}</span>
                        </span>
                      </div>
                    </Field>
                  ) : null}
                </div>
                {gere ? (
                  <div className="flex items-center justify-end gap-2.5 flex-wrap pt-1">
                    <button type="submit" formAction={envoyerTestExpediteur} className="btn-contour btn-contour-sm text-ink hover:bg-surface-2">
                      <Send size={14} /> M’envoyer un test
                    </button>
                    <SubmitButton pendingLabel="Enregistrement…"><Save size={15} /> Enregistrer</SubmitButton>
                  </div>
                ) : null}
              </fieldset>
            </Panneau>
          </form>

          <form action={enregistrerAlertes}>
            <Panneau titre="Alertes de l’équipe" sousTitre="L’adresse qui reçoit les nouvelles adhésions, les rendez-vous et les questions des visiteurs" teinte="bleu">
              <fieldset disabled={!gere} className="m-0 p-0 border-0 min-w-0 flex flex-col gap-4">
                {verrou}
                <Field label="Courriel de l’équipe">
                  <input name="courrielEquipe" type="email" maxLength={200} defaultValue={brut?.courrielEquipe ?? ""} placeholder={reglages.courrielEquipe} className={`${INPUT} sm:max-w-[420px]`} />
                </Field>
                {enregistrer}
              </fieldset>
            </Panneau>
          </form>

        </div>
      ) : null}

      {onglet === "couleurs" ? (
        <form action={enregistrerCouleurs}>
          <Panneau titre="Thème" sousTitre="Vos espaces, la page de connexion et d’adhésion, et les pages publiques des événements" teinte="degrade">
            <fieldset disabled={!gere} className="m-0 p-0 border-0 min-w-0 flex flex-col gap-4">
              {verrou}
              <ReglageCouleurs
                initiales={{
                  couleurPrincipale: brut?.couleurPrincipale ?? "",
                  couleurLaterale: brut?.couleurLaterale ?? "",
                  couleurLaterale2: brut?.couleurLaterale2 ?? "",
                  couleurHaut: brut?.couleurHaut ?? "",
                  couleurTexteLaterale: brut?.couleurTexteLaterale ?? "",
                  couleurTexteHaut: brut?.couleurTexteHaut ?? "",
                  couleurConnexion: brut?.couleurConnexion ?? "",
                  couleurFondConnexion: brut?.couleurFondConnexion ?? "",
                  couleurTexteConnexion: brut?.couleurTexteConnexion ?? "",
                  couleurEvenementHaut: brut?.couleurEvenementHaut ?? "",
                  couleurEvenementPied: brut?.couleurEvenementPied ?? "",
                  couleurEvenementPied2: brut?.couleurEvenementPied2 ?? "",
                }}
                logo={brut?.logo?.trim() || null}
              />
              {enregistrer}
            </fieldset>
          </Panneau>
        </form>
      ) : null}

      {onglet === "reseaux" ? (
        <form action={enregistrerReseaux}>
          <Panneau titre="Réseaux sociaux" sousTitre="Les icônes du bas des courriels (newsletter, rappels)" teinte="degrade">
            <fieldset disabled={!gere} className="m-0 p-0 border-0 min-w-0 flex flex-col gap-4">
              {verrou}
              <div className="grid gap-4 sm:grid-cols-2">
                {RESEAUX_LIBELLES.map((r) => (
                  <Field key={r.cle} label={r.libelle}>
                    <input name={r.cle} inputMode="url" maxLength={500} defaultValue={brut?.[r.cle] ?? ""} placeholder={r.exemple} className={INPUT} />
                  </Field>
                ))}
              </div>
              {enregistrer}
            </fieldset>
          </Panneau>
        </form>
      ) : null}

      {onglet === "paiements" ? (
        <Panneau titre="Paiements en ligne" sousTitre="Les cotisations payées en ligne arrivent sur le compte de la Chambre" teinte="bleu">
          <div className="flex flex-col gap-4">
            {verrou}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <PasserelleStripe disponible={stripeConfigure()} compte={compte} gere={gere} />
              <PasserellePaypal adresse={paypal} gere={gere} />
            </div>
          </div>
        </Panneau>
      ) : null}

      {onglet === "cotisations" ? (
        <form action={enregistrerDelais}>
          <Panneau titre="Délais de paiement" sousTitre="Quand une facture passe en retard, et ce qui arrive à un membre en retard" teinte="rouge">
            <fieldset disabled={!gere} className="group/delais m-0 p-0 border-0 min-w-0 flex flex-col gap-4">
              {verrou}
              <div className="grid gap-4 sm:grid-cols-2 sm:max-w-[560px]">
                <Field label="Délai de règlement (jours)">
                  <input name="delaiReglement" type="number" min={1} max={DELAI_MAX} required defaultValue={delais.reglement} className={INPUT} />
                </Field>
                <div className="transition-opacity group-has-[input[value=aucune]:checked]/delais:opacity-45">
                  <Field label="Restriction après (jours de retard)">
                    <input name="delaiBlocage" type="number" min={1} max={DELAI_MAX} required defaultValue={delais.blocage} className={INPUT} />
                  </Field>
                </div>
              </div>
              <fieldset className="m-0 p-0 border-0 min-w-0">
                <legend className="block text-[12.3px] font-semibold text-muted mb-2">Après ce délai</legend>
                <div className="flex flex-col gap-2">
                  {[
                    { v: "lecture", l: "Lecture seule : le membre consulte tout, sans s’inscrire, réserver ni télécharger" },
                    { v: "blocage", l: "Accès bloqué : seuls le profil et les cotisations restent ouverts" },
                    { v: "aucune", l: "Ne jamais restreindre" },
                  ].map((o) => (
                    <label key={o.v} className="flex items-center gap-2.5 text-[13.5px] cursor-pointer">
                      <input type="radio" name="restrictionRetard" value={o.v} defaultChecked={delais.restriction === o.v} className="size-4 accent-[var(--accent)]" />
                      {o.l}
                    </label>
                  ))}
                </div>
              </fieldset>
              {enregistrer}
            </fieldset>
          </Panneau>
        </form>
      ) : null}

    </>
  );
}
