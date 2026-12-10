import { NextResponse, type NextRequest } from "next/server";
import {
  avecMessage,
  CHEMIN_CONNEXION_STRIPE,
  clientConnectStripe,
  COOKIE_CONNEXION_STRIPE,
  DUREE_CONNEXION_STRIPE,
  lireBillet,
  memeEtat,
  redirectionStripe,
  terminerConnexionStripe,
  urlAutorisationStripe,
} from "@/lib/connexion-stripe";
import { prismaSysteme as db } from "@/lib/db";
import { stripeConfigure } from "@/lib/stripe";

export const dynamic = "force-dynamic";

function vers(url: string, billet?: string) {
  const r = NextResponse.redirect(url, 303);
  r.headers.set("Cache-Control", "no-store");
  if (billet) {
    r.cookies.set(COOKIE_CONNEXION_STRIPE, billet, {
      httpOnly: true,
      secure: redirectionStripe().startsWith("https:"),
      sameSite: "lax",
      path: CHEMIN_CONNEXION_STRIPE,
      maxAge: DUREE_CONNEXION_STRIPE / 1000,
    });
  } else {
    r.cookies.set(COOKIE_CONNEXION_STRIPE, "", { path: CHEMIN_CONNEXION_STRIPE, maxAge: 0 });
  }
  return r;
}

const expire = () =>
  new Response("La connexion à Stripe a expiré. Recommencez depuis Finances › Passerelles de paiement.", {
    status: 400,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const clientId = clientConnectStripe();

  const depart = sp.get("b");
  if (depart) {
    const billet = lireBillet(depart);
    if (!billet) return expire();
    if (!clientId || !stripeConfigure()) return vers(avecMessage(billet.retour, "Le paiement par carte n’est pas encore disponible.", true));
    const c = await db.chambre.findUnique({ where: { id: billet.chambreId }, select: { nom: true, profil: { select: { email: true } } } });
    if (!c) return expire();
    return vers(urlAutorisationStripe(clientId, depart, { nom: c.nom, email: c.profil?.email }), depart);
  }

  const brut = req.cookies.get(COOKIE_CONNEXION_STRIPE)?.value;
  const billet = lireBillet(brut);
  if (!brut || !billet) return expire();
  if (!memeEtat(brut, sp.get("state"))) return vers(avecMessage(billet.retour, "La connexion à Stripe a expiré : recommencez.", true));
  if (sp.get("error") === "access_denied") return vers(billet.retour);
  const code = sp.get("code");
  if (sp.get("error") || !code || code.length > 500 || !clientId || !stripeConfigure()) {
    return vers(avecMessage(billet.retour, "Stripe n’a pas pu connecter le compte : recommencez.", true));
  }

  try {
    const issue = await terminerConnexionStripe(billet.chambreId, code);
    if (issue === "deja_pris") return vers(avecMessage(billet.retour, "Ce compte Stripe est déjà relié à une autre Chambre.", true));
    return vers(avecMessage(billet.retour, issue === "connecte" ? "Compte Stripe connecté" : "Compte Stripe relié : Stripe demande encore quelques informations avant d’accepter les paiements."));
  } catch (e) {
    console.error("[stripe] connexion OAuth du compte de la Chambre", e);
    return vers(avecMessage(billet.retour, "Stripe n’a pas pu connecter le compte : recommencez.", true));
  }
}
