import { CheckCircle2, CircleMinus, Clock, ExternalLink } from "lucide-react";
import { Pill } from "@/components/ui";
import { ConnexionPaypal } from "@/components/admin/ConnexionPasserelles";
import { CartePasserelle, LIEN_RETIRER } from "@/components/admin/reglages";
import { BOUTON_CLAIR } from "@/components/champ-style";
import { retirerPaypal } from "@/lib/actions/parametres";

function LogoPaypal() {
  return (
    <span className="grid place-items-center size-12 shrink-0 rounded-[12px] bg-[#003087]" aria-hidden>
      <span className="text-[26px] font-extrabold italic leading-none text-white">
        P<span className="text-[#009cde] -ml-1.5">P</span>
      </span>
    </span>
  );
}

export function PasserellePaypal({ adresse, automatique, test, gere }: { adresse: string; automatique: boolean; test: boolean; gere: boolean }) {
  const manuel = !automatique && Boolean(adresse);
  const retirer = gere ? (
    <form action={retirerPaypal} className="ml-auto">
      <button type="submit" className={LIEN_RETIRER}>Retirer</button>
    </form>
  ) : null;

  return (
    <CartePasserelle
      logo={<LogoPaypal />}
      nom="PayPal"
      detail={test ? "Compte PayPal · mode test" : "Compte PayPal"}
      etapes={[manuel ? { nom: "Adresse PayPal", detail: adresse } : { nom: "Compte PayPal Business" }, { nom: "Client ID et Secret" }, { nom: "Paiements automatiques" }]}
      faites={automatique ? 3 : manuel ? 1 : 0}
      statut={
        automatique ? (
          <Pill tone="ok" nu icon={<CheckCircle2 size={13} aria-hidden />}>Connecté</Pill>
        ) : manuel ? (
          <Pill tone="warn" nu icon={<Clock size={13} aria-hidden />}>Paiement manuel</Pill>
        ) : (
          <Pill tone="muted" nu icon={<CircleMinus size={13} aria-hidden />}>Non connecté</Pill>
        )
      }
      actions={
        automatique ? (
          <>
            <a href={test ? "https://www.sandbox.paypal.com/signin" : "https://www.paypal.com/signin"} target="_blank" rel="noopener noreferrer" className={BOUTON_CLAIR}>
              <ExternalLink size={15} aria-hidden /> Se connecter
            </a>
            {retirer}
          </>
        ) : gere ? (
          <>
            <ConnexionPaypal />
            {manuel ? retirer : null}
          </>
        ) : null
      }
    />
  );
}
