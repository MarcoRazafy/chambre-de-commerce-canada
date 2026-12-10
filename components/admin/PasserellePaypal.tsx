import { CheckCircle2, LogIn } from "lucide-react";
import { Pill } from "@/components/ui";
import { ConnexionPaypal } from "@/components/admin/ConnexionPasserelles";
import { CartePasserelle } from "@/components/admin/reglages";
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
      <button type="submit" className="btn-contour btn-contour-sm text-bad hover:bg-surface-2">Retirer</button>
    </form>
  ) : null;

  return (
    <CartePasserelle
      logo={<LogoPaypal />}
      nom="PayPal"
      detail={manuel ? adresse : test ? "Compte PayPal · mode test" : "Compte PayPal"}
      connecte={automatique}
      statut={
        automatique ? (
          <Pill tone="ok" icon={<CheckCircle2 size={13} aria-hidden />}>Connecté</Pill>
        ) : manuel ? (
          <Pill tone="warn">Paiement manuel</Pill>
        ) : (
          <Pill tone="muted">Non connecté</Pill>
        )
      }
      actions={
        automatique ? (
          <>
            <a href={test ? "https://www.sandbox.paypal.com/signin" : "https://www.paypal.com/signin"} target="_blank" rel="noopener noreferrer" className="btn-contour btn-contour-sm text-ink hover:bg-surface-2 no-underline">
              <LogIn size={14} aria-hidden /> Se connecter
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
