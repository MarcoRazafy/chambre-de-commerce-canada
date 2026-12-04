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

export function PasserellePaypal({ adresse, gere }: { adresse: string; gere: boolean }) {
  const connecte = Boolean(adresse);

  return (
    <CartePasserelle
      logo={<LogoPaypal />}
      nom="PayPal"
      detail={connecte ? adresse : "Compte PayPal"}
      connecte={connecte}
      statut={connecte ? <Pill tone="ok" icon={<CheckCircle2 size={13} aria-hidden />}>Connecté</Pill> : <Pill tone="muted">Non connecté</Pill>}
      actions={
        connecte ? (
          <>
            <a href="https://www.paypal.com/signin" target="_blank" rel="noopener noreferrer" className="btn-contour btn-contour-sm text-ink hover:bg-surface-2 no-underline">
              <LogIn size={14} aria-hidden /> Se connecter
            </a>
            {gere ? (
              <form action={retirerPaypal} className="ml-auto">
                <button type="submit" className="btn-contour btn-contour-sm text-bad hover:bg-surface-2">Retirer</button>
              </form>
            ) : null}
          </>
        ) : gere ? (
          <ConnexionPaypal />
        ) : null
      }
    />
  );
}
