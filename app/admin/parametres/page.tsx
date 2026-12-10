import { redirect } from "next/navigation";
import { Eye, Lock, LockOpen, Mail, Save, Send } from "lucide-react";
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
import { RESEAUX, type Reseau } from "@/lib/lettre-blocs";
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
import { ChoixPageTheme, FournisseurPageTheme } from "@/components/admin/ChoixPageTheme";
import { clientConnectStripe } from "@/lib/connexion-stripe";
import { PasserelleStripe } from "@/components/admin/PasserelleStripe";
import { PasserellePaypal } from "@/components/admin/PasserellePaypal";
import { ChampsExpediteur } from "@/components/admin/ChampsExpediteur";
import { ReglageReseaux } from "@/components/admin/ReglageReseaux";
import { AVANT_SUFFIXE, AvecSuffixe, PiedReglages, Section } from "@/components/admin/reglages";
import { getDelais } from "@/lib/delais-chambre";
import { DELAI_MAX } from "@/lib/delais";
import { cadreVisible } from "@/lib/cadre-logo";
import { LOGO_EVENEMENTS, logoConnexion, logoMenu, tailleReglee } from "@/lib/taille-logo";

const ONGLETS = [
  { cle: "courriels", libelle: "Courriels" },
  { cle: "couleurs", libelle: "Thème" },
  { cle: "reseaux", libelle: "Réseaux sociaux" },
  { cle: "cotisations", libelle: "Cotisations" },
  { cle: "paiements", libelle: "Paiements en ligne" },
] as const;

const RESTRICTIONS = [
  { v: "lecture", titre: "Lecture seule", detail: "Le membre consulte tout, sans s’inscrire, réserver ni télécharger", Icone: Eye },
  { v: "blocage", titre: "Accès bloqué", detail: "Seuls le profil et les cotisations restent ouverts", Icone: Lock },
  { v: "aucune", titre: "Ne jamais restreindre", detail: "Accès complet, quel que soit le retard", Icone: LockOpen },
] as const;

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
  const paypal = onglet === "paiements"
    ? await prisma.coordonneesPaiement.findFirst({ select: { paypal: true, paypalClientId: true, paypalEnv: true } })
    : null;
  if (onglet === "paiements" && sp.stripe) {
    const ici = "/admin/parametres?onglet=paiements";
    if (sp.stripe === "reprendre" && gere) redirect(await lienInscriptionStripe(await chambreCourante(), await urlPublique(ici)));
    if (compte?.stripeCompteId) {
      const actif = await majCompteStripe(compte.stripeCompteId);
      redirectWithFlash(ici, actif ? "Compte Stripe connecté" : "Inscription chez Stripe à terminer");
    }
  }
  const nomEntreprise = completerProfil(brut).nom;
  const { logo: logoChambre, couverture } = completerProfil(brut);
  const cadreLogo = onglet === "couleurs" ? await cadreVisible(logoChambre) : null;

  const domaine = brut?.expediteurDomaine ?? "";
  const etat = onglet === "courriels" && domaine ? await etatDomaineChambre(await chambreCourante(), domaine) : null;
  const adresse = brut?.expediteurEmail ?? "";
  const locale = domaine && adresse.endsWith(`@${domaine}`) ? adresse.slice(0, -domaine.length - 1) : "";
  const actif = etat?.etat === "valide" && locale ? domaine : domaineDe(adresseServeur());

  const verrou = !gere ? (
    <p className="m-0 flex items-center gap-2 text-[13px] text-muted"><Lock size={14} aria-hidden /> Réservé aux admins.</p>
  ) : null;
  const pied = gere ? (
    <PiedReglages>
      <SubmitButton pendingLabel="Enregistrement…"><Save size={15} /> Enregistrer</SubmitButton>
    </PiedReglages>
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
                {pied}
              </fieldset>
            </Panneau>
          </form>

        </div>
      ) : null}

      {onglet === "couleurs" ? (
        <form action={enregistrerCouleurs}>
          <FournisseurPageTheme>
            <Panneau titre="Thème" sousTitre="Vos espaces, la page de connexion et d’adhésion, et les pages publiques des événements" teinte="degrade" action={<ChoixPageTheme />}>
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
                  tailles={{
                    connexion: tailleReglee(brut?.tailleLogoConnexion, logoConnexion(Boolean(couverture))) ?? null,
                    evenements: tailleReglee(brut?.tailleLogoEvenements, LOGO_EVENEMENTS) ?? null,
                    menu: tailleReglee(brut?.tailleLogoMenu, logoMenu(Boolean(brut?.logo?.trim()))) ?? null,
                  }}
                  nom={nomEntreprise}
                  nomLogo={brut?.nomLogoEvenements ?? true}
                  apercuLogo={logoChambre}
                  cadreLogo={cadreLogo}
                  couverture={couverture}
                />
                {pied}
              </fieldset>
            </Panneau>
          </FournisseurPageTheme>
        </form>
      ) : null}

      {onglet === "reseaux" ? (
        <form action={enregistrerReseaux}>
          <Panneau titre="Réseaux sociaux" sousTitre="Les icônes du bas des courriels (newsletter, rappels)" teinte="rouge">
            <fieldset disabled={!gere} className="m-0 p-0 border-0 min-w-0 flex flex-col gap-4">
              {verrou}
              <ReglageReseaux initiales={Object.fromEntries(RESEAUX.map((r) => [r, brut?.[r] ?? ""])) as Record<Reseau, string>} />
              {pied}
            </fieldset>
          </Panneau>
        </form>
      ) : null}

      {onglet === "paiements" ? (
        <Panneau titre="Paiements en ligne" sousTitre="Les cotisations payées en ligne arrivent sur le compte de la Chambre" teinte="bleu">
          <div className="flex flex-col gap-4">
            {verrou}
            <div className="grid gap-4 md:grid-cols-2">
              <PasserelleStripe disponible={stripeConfigure()} oauth={Boolean(clientConnectStripe())} compte={compte} gere={gere} />
              <PasserellePaypal adresse={paypal?.paypal ?? ""} automatique={Boolean(paypal?.paypalClientId)} test={paypal?.paypalEnv === "sandbox"} gere={gere} />
            </div>
          </div>
        </Panneau>
      ) : null}

      {onglet === "cotisations" ? (
        <form action={enregistrerDelais}>
          <Panneau titre="Délais de paiement" sousTitre="Quand une facture passe en retard, et ce qui arrive à un membre en retard" teinte="rouge">
            <fieldset disabled={!gere} className="group/delais m-0 p-0 border-0 min-w-0 flex flex-col gap-4">
              {verrou}
              <Section id="reglage-delais" titre="Délais">
                <div className="grid gap-4 sm:grid-cols-2 sm:max-w-[600px]">
                  <Field label="Délai de règlement">
                    <AvecSuffixe suffixe="jours">
                      <input name="delaiReglement" type="number" inputMode="numeric" min={1} max={DELAI_MAX} required defaultValue={delais.reglement} className={`${INPUT} ${AVANT_SUFFIXE}`} />
                    </AvecSuffixe>
                  </Field>
                  <div className="transition-opacity group-has-[input[value=aucune]:checked]/delais:opacity-45">
                    <Field label="Restriction après">
                      <AvecSuffixe suffixe="jours de retard">
                        <input name="delaiBlocage" type="number" inputMode="numeric" min={1} max={DELAI_MAX} required defaultValue={delais.blocage} className={`${INPUT} ${AVANT_SUFFIXE}`} />
                      </AvecSuffixe>
                    </Field>
                  </div>
                </div>
              </Section>
              <Section id="reglage-restriction" titre="Après ce délai">
                <div role="radiogroup" aria-labelledby="reglage-restriction" className="grid gap-3 md:grid-cols-3">
                  {RESTRICTIONS.map(({ v, titre, detail, Icone }) => (
                    <label
                      key={v}
                      className="group/choix relative flex gap-3 rounded-[var(--radius-m)] border border-line bg-surface p-4 pr-10 cursor-pointer transition-colors hover:border-line-champ has-[:checked]:border-accent has-[:checked]:bg-accent-soft/60"
                    >
                      <input type="radio" name="restrictionRetard" value={v} defaultChecked={delais.restriction === v} className="absolute right-4 top-4 m-0 size-4 accent-[var(--accent)]" />
                      <span className="grid place-items-center size-9 shrink-0 rounded-[10px] bg-surface-2 text-muted transition-colors group-has-[:checked]/choix:bg-accent group-has-[:checked]/choix:text-white" aria-hidden>
                        <Icone size={17} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-semibold text-ink">{titre}</span>
                        <span className="block mt-0.5 text-[12.5px] leading-snug text-muted">{detail}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </Section>
              {pied}
            </fieldset>
          </Panneau>
        </form>
      ) : null}

    </>
  );
}
