import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { EnTeteAdmin, Panneau } from "@/components/admin/ui";
import { Saillant } from "@/components/ui";
import { PasserelleStripe } from "@/components/admin/PasserelleStripe";
import { PasserellePaypal } from "@/components/admin/PasserellePaypal";
import { estAdministrateur } from "@/lib/autorisations";
import { chambreCourante } from "@/lib/chambre-courante";
import { clientConnectStripe } from "@/lib/connexion-stripe";
import { urlPublique } from "@/lib/courriel";
import { prisma } from "@/lib/db";
import { lienInscriptionStripe, majCompteStripe } from "@/lib/encaissement-stripe";
import { redirectWithFlash } from "@/lib/flash";
import { PAGE_PASSERELLES } from "@/lib/pages-reglages";
import { getCurrentUser } from "@/lib/session";
import { stripeConfigure } from "@/lib/stripe";

export default async function Passerelles({ searchParams }: { searchParams: Promise<{ stripe?: string }> }) {
  const sp = await searchParams;
  const moi = await getCurrentUser("admin");
  const gere = estAdministrateur(moi);
  const [compte, paypal] = await Promise.all([
    prisma.chambre.findFirst({ select: { stripeCompteId: true, stripeCompteActif: true, stripeComptePays: true } }),
    prisma.coordonneesPaiement.findFirst({ select: { paypal: true, paypalClientId: true, paypalEnv: true } }),
  ]);
  if (sp.stripe) {
    if (sp.stripe === "reprendre" && gere) redirect(await lienInscriptionStripe(await chambreCourante(), await urlPublique(PAGE_PASSERELLES)));
    if (compte?.stripeCompteId) {
      const actif = await majCompteStripe(compte.stripeCompteId);
      redirectWithFlash(PAGE_PASSERELLES, actif ? "Compte Stripe connecté" : "Inscription chez Stripe à terminer");
    }
  }

  return (
    <>
      <EnTeteAdmin surtitre="Finances" titre={<>Passerelles de <Saillant>paiement</Saillant></>} />

      <Panneau titre="Paiements en ligne" sousTitre="Les cotisations payées en ligne arrivent sur le compte de la Chambre" teinte="bleu">
        <div className="flex flex-col gap-4">
          {!gere ? (
            <p className="m-0 flex items-center gap-2 text-[13px] text-muted"><Lock size={14} aria-hidden /> Réservé aux admins.</p>
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            <PasserelleStripe disponible={stripeConfigure()} oauth={Boolean(clientConnectStripe())} compte={compte} gere={gere} />
            <PasserellePaypal adresse={paypal?.paypal ?? ""} automatique={Boolean(paypal?.paypalClientId)} test={paypal?.paypalEnv === "sandbox"} gere={gere} />
          </div>
        </div>
      </Panneau>
    </>
  );
}
