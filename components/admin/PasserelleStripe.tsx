import { ArrowRight, CheckCircle2, CircleMinus, Clock, ExternalLink } from "lucide-react";
import { Pill } from "@/components/ui";
import { ConnexionStripe } from "@/components/admin/ConnexionPasserelles";
import { CartePasserelle, LIEN_RETIRER } from "@/components/admin/reglages";
import { BOUTON_CLAIR, BOUTON_NUIT } from "@/components/champ-style";
import { retirerStripe } from "@/lib/actions/parametres";

function LogoStripe() {
  return (
    <span className="grid place-items-center size-12 shrink-0 rounded-[12px] bg-[#635BFF]" aria-hidden>
      <svg viewBox="0 0 24 24" width="24" height="24" fill="#fff">
        <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z" />
      </svg>
    </span>
  );
}

export function PasserelleStripe({
  disponible,
  oauth,
  compte,
  gere,
}: {
  disponible: boolean;
  oauth: boolean;
  compte: { stripeCompteId: string | null; stripeCompteActif: boolean; stripeComptePays: string | null } | null;
  gere: boolean;
}) {
  const connecte = disponible && !!compte?.stripeCompteActif;
  const enCours = disponible && !connecte && !!compte?.stripeCompteId;

  const retirer = gere ? (
    <form action={retirerStripe} className="ml-auto">
      <button type="submit" className={LIEN_RETIRER}>Retirer</button>
    </form>
  ) : null;

  return (
    <CartePasserelle
      logo={<LogoStripe />}
      nom="Stripe"
      detail="Carte bancaire"
      attenue={!disponible}
      etapes={[{ nom: "Compte Stripe" }, { nom: "Informations de la Chambre" }, { nom: "Paiements par carte" }]}
      faites={connecte ? 3 : enCours ? 1 : 0}
      statut={
        connecte ? (
          <Pill tone="ok" nu icon={<CheckCircle2 size={13} aria-hidden />}>Connecté</Pill>
        ) : enCours ? (
          <Pill tone="warn" nu icon={<Clock size={13} aria-hidden />}>Inscription à terminer</Pill>
        ) : !disponible ? (
          <Pill tone="muted" nu icon={<CircleMinus size={13} aria-hidden />}>Indisponible</Pill>
        ) : (
          <Pill tone="muted" nu icon={<CircleMinus size={13} aria-hidden />}>Non connecté</Pill>
        )
      }
      actions={
        connecte ? (
          <>
            <a href="https://dashboard.stripe.com/login" target="_blank" rel="noopener noreferrer" className={BOUTON_CLAIR}>
              <ExternalLink size={15} aria-hidden /> Se connecter
            </a>
            {retirer}
          </>
        ) : enCours && gere ? (
          <>
            <ConnexionStripe enCours oauth={oauth} />
            {retirer}
          </>
        ) : gere && disponible ? (
          <ConnexionStripe enCours={false} oauth={oauth} />
        ) : gere ? (
          <button type="button" disabled className={BOUTON_NUIT}>
            Connecter <ArrowRight size={16} aria-hidden />
          </button>
        ) : null
      }
    />
  );
}
