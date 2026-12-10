import "server-only";

import { timingSafeEqual } from "node:crypto";
import { adresseSitePlateforme } from "@/lib/adresse-chambre";
import { ADRESSE_PLATEFORME } from "@/lib/courriel";
import { prismaSysteme as db } from "@/lib/db";
import { majCompteStripe } from "@/lib/encaissement-stripe";
import { signer } from "@/lib/signature";
import { stripe } from "@/lib/stripe";

export const COOKIE_CONNEXION_STRIPE = "stripe_connexion";
export const CHEMIN_CONNEXION_STRIPE = "/api/paiements/stripe/connexion";
export const DUREE_CONNEXION_STRIPE = 15 * 60_000;

export const clientConnectStripe = () => process.env.STRIPE_CONNECT_CLIENT_ID?.trim() || null;
export const redirectionStripe = () => `${adresseSitePlateforme() ?? ADRESSE_PLATEFORME}${CHEMIN_CONNEXION_STRIPE}`;

export type BilletConnexion = { chambreId: string; retour: string; expire: number };

const egale = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function scellerBillet(b: BilletConnexion): string {
  const charge = Buffer.from(JSON.stringify(b)).toString("base64url");
  return `${charge}.${signer(charge, "connexion-stripe")}`;
}

export function lireBillet(brut: string | null | undefined, maintenant = Date.now()): BilletConnexion | null {
  if (!brut || brut.length > 2000) return null;
  const i = brut.lastIndexOf(".");
  if (i < 0) return null;
  const charge = brut.slice(0, i);
  if (!egale(brut.slice(i + 1), signer(charge, "connexion-stripe"))) return null;
  try {
    const b = JSON.parse(Buffer.from(charge, "base64url").toString("utf8")) as Partial<BilletConnexion>;
    if (typeof b.chambreId !== "string" || typeof b.retour !== "string" || typeof b.expire !== "number") return null;
    if (b.expire <= maintenant || !/^https?:\/\//.test(b.retour)) return null;
    return { chambreId: b.chambreId, retour: b.retour, expire: b.expire };
  } catch {
    return null;
  }
}

export const etatDuBillet = (billet: string) => signer(billet, "etat-stripe");
export const memeEtat = (billet: string, etat: string | null) => Boolean(etat) && egale(etat!, etatDuBillet(billet));

export function urlAutorisationStripe(clientId: string, billet: string, chambre: { nom?: string | null; email?: string | null }): string {
  const q = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    scope: "read_write",
    state: etatDuBillet(billet),
    redirect_uri: redirectionStripe(),
  });
  if (chambre.email) q.set("stripe_user[email]", chambre.email);
  if (chambre.nom) q.set("stripe_user[business_name]", chambre.nom);
  return `https://connect.stripe.com/oauth/authorize?${q}`;
}

export function avecMessage(adresse: string, message: string, erreur = false): string {
  const u = new URL(adresse);
  u.searchParams.set("msg", message);
  if (erreur) u.searchParams.set("ton", "erreur");
  else u.searchParams.delete("ton");
  return u.toString();
}

export async function terminerConnexionStripe(chambreId: string, code: string): Promise<"connecte" | "a_terminer" | "deja_pris"> {
  const r = await stripe().oauth.token({ grant_type: "authorization_code", code });
  const compte = r.stripe_user_id;
  if (!compte) throw new Error("Stripe n'a pas donné de compte");
  const ailleurs = await db.chambre.findFirst({ where: { stripeCompteId: compte, NOT: { id: chambreId } }, select: { id: true } });
  if (ailleurs) return "deja_pris";
  await db.chambre.update({ where: { id: chambreId }, data: { stripeCompteId: compte, stripeCompteActif: false, stripeComptePays: null } });
  return (await majCompteStripe(compte)) ? "connecte" : "a_terminer";
}

export async function deconnecterStripe(chambreId: string): Promise<void> {
  const c = await db.chambre.findUnique({ where: { id: chambreId }, select: { stripeCompteId: true } });
  const clientId = clientConnectStripe();
  if (c?.stripeCompteId && clientId) {
    await stripe()
      .oauth.deauthorize({ client_id: clientId, stripe_user_id: c.stripeCompteId })
      .catch((e) => console.warn("[stripe] déconnexion du compte", e instanceof Error ? e.message : e));
  }
  await db.chambre.update({ where: { id: chambreId }, data: { stripeCompteId: null, stripeCompteActif: false, stripeComptePays: null } });
}
