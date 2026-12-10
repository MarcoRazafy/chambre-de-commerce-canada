import { avecChambre } from "@/lib/chambre-courante";
import { prismaSysteme as db } from "@/lib/db";
import { conclurePaiement } from "@/lib/paiements";
import { conclureCommandePaypal } from "@/lib/paypal";

export const dynamic = "force-dynamic";

const vers = (chemin: string) => new Response(null, { status: 303, headers: { Location: chemin, "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const suite = p.get("vers") ?? "/";
  const retour = suite.startsWith("/") && !suite.startsWith("//") && !suite.includes("\\") ? suite : "/";
  const commande = p.get("token") ?? "";
  if (/^[A-Z0-9-]{5,40}$/i.test(commande)) {
    try {
      const paiement = await db.paiement.findFirst({
        where: { mode: "paypal", transaction: commande, statut: "en_cours" },
        select: { chambreId: true, devise: true },
      });
      if (paiement) {
        await avecChambre(paiement.chambreId, async () => {
          const etat = await conclureCommandePaypal(commande, paiement.devise);
          if (etat) await conclurePaiement(etat, { paypal: commande, ...etat });
        });
      }
    } catch (e) {
      console.error("[paypal] retour de paiement non appliqué", e);
    }
  }
  return vers(retour);
}
