import "server-only";

import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { dechiffrer } from "@/lib/secret-chiffre";
import type { EtatPaiement } from "@/lib/vanillapay";

export type EnvPaypal = "live" | "sandbox";
export type ClesPaypal = { clientId: string; secret: string; env: EnvPaypal };

const API: Record<EnvPaypal, string> = {
  live: "https://api-m.paypal.com",
  sandbox: "https://api-m.sandbox.paypal.com",
};

export const devisePaypal = (devise: string) => devise.toUpperCase() !== "MGA";
export const montantPaypal = (montant: number) => montant.toFixed(2);
const court = (s: string, max = 127) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

const jetons = new Map<string, { valeur: string; expire: number }>();

async function jeton(c: ClesPaypal): Promise<string | null> {
  const cle = `${c.env}:${c.clientId}:${createHash("sha256").update(c.secret).digest("base64url")}`;
  const garde = jetons.get(cle);
  if (garde && garde.expire > Date.now()) return garde.valeur;
  const r = await fetch(`${API[c.env]}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${c.clientId}:${c.secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (r.status === 401 || r.status === 400) return null;
  if (!r.ok) throw new Error(`PayPal ${r.status} à la demande de jeton`);
  const j = (await r.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) return null;
  jetons.set(cle, { valeur: j.access_token, expire: Date.now() + Math.max(60, (j.expires_in ?? 600) - 120) * 1000 });
  return j.access_token;
}

export async function verifierClesPaypal(clientId: string, secret: string): Promise<EnvPaypal | null> {
  for (const env of ["live", "sandbox"] as const) {
    if (await jeton({ clientId, secret, env })) return env;
  }
  return null;
}

export async function clesPaypal(): Promise<ClesPaypal | null> {
  const c = await prisma.coordonneesPaiement.findFirst({ select: { paypalClientId: true, paypalSecret: true, paypalEnv: true } });
  if (!c?.paypalClientId || !c.paypalSecret) return null;
  const secret = dechiffrer(c.paypalSecret);
  if (!secret) {
    console.error("[paypal] secret de la Chambre illisible : reconnectez PayPal");
    return null;
  }
  return { clientId: c.paypalClientId, secret, env: c.paypalEnv === "sandbox" ? "sandbox" : "live" };
}

type Commande = {
  id?: string;
  status?: string;
  links?: { rel?: string; href?: string }[];
  purchase_units?: {
    custom_id?: string;
    reference_id?: string;
    payments?: { captures?: { id?: string; status?: string; amount?: { currency_code?: string; value?: string } }[] };
  }[];
};

async function appel(c: ClesPaypal, chemin: string, init: { method: "GET" | "POST"; corps?: unknown; idem?: string }): Promise<{ statut: number; json: Commande & { name?: string; debug_id?: string } }> {
  const t = await jeton(c);
  if (!t) throw new Error("PayPal refuse les clés de la Chambre");
  const r = await fetch(`${API[c.env]}${chemin}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${t}`,
      "Content-Type": "application/json",
      ...(init.idem ? { "PayPal-Request-Id": init.idem } : {}),
    },
    ...(init.method === "POST" ? { body: JSON.stringify(init.corps ?? {}) } : {}),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  return { statut: r.status, json: (await r.json().catch(() => ({}))) as Commande };
}

export function corpsCommande(r: {
  reference: string;
  montant: number;
  devise: string;
  libelle: string;
  marque: string;
  retour: string;
  annulation: string;
  email?: string | null;
}) {
  return {
    intent: "CAPTURE",
    purchase_units: [
      {
        reference_id: r.reference,
        custom_id: r.reference,
        description: court(r.libelle),
        amount: { currency_code: r.devise.toUpperCase(), value: montantPaypal(r.montant) },
      },
    ],
    payment_source: {
      paypal: {
        ...(r.email ? { email_address: r.email } : {}),
        experience_context: {
          brand_name: court(r.marque),
          shipping_preference: "NO_SHIPPING",
          user_action: "PAY_NOW",
          return_url: r.retour,
          cancel_url: r.annulation,
        },
      },
    },
  };
}

export async function creerCommandePaypal(c: ClesPaypal, r: Parameters<typeof corpsCommande>[0]): Promise<{ id: string; url: string }> {
  const { statut, json } = await appel(c, "/v2/checkout/orders", { method: "POST", corps: corpsCommande(r), idem: r.reference });
  const url = json.links?.find((l) => l.rel === "payer-action" || l.rel === "approve")?.href;
  if (statut >= 300 || !json.id || !url) throw new Error(`PayPal ${statut} ${json.name ?? ""} ${json.debug_id ?? ""}`.trim());
  return { id: json.id, url };
}

export function etatDeCommande(o: Commande, devise: string): EtatPaiement | null {
  const u = o.purchase_units?.[0];
  const reference = u?.custom_id ?? u?.reference_id;
  if (!reference) return null;
  const capture = u?.payments?.captures?.[0];
  const transaction = capture?.id ?? o.id ?? null;
  if (o.status === "VOIDED" || capture?.status === "DECLINED" || capture?.status === "FAILED") {
    return { reference, reussi: false, echoue: true, montant: null, transaction };
  }
  if (capture?.status !== "COMPLETED") return null;
  const montant = capture.amount?.currency_code === devise.toUpperCase() ? Number(capture.amount.value) : -1;
  return { reference, reussi: true, echoue: false, montant: Number.isFinite(montant) ? montant : -1, transaction };
}

export async function conclureCommandePaypal(commande: string, devise: string): Promise<EtatPaiement | null> {
  if (!/^[A-Z0-9-]{5,40}$/i.test(commande)) return null;
  const c = await clesPaypal();
  if (!c) return null;
  const lue = await appel(c, `/v2/checkout/orders/${commande}`, { method: "GET" });
  let o = lue.statut < 300 ? lue.json : null;
  if (o?.status === "APPROVED") {
    const prise = await appel(c, `/v2/checkout/orders/${commande}/capture`, { method: "POST", idem: `capture-${commande}` });
    o = prise.statut < 300 ? prise.json : (await appel(c, `/v2/checkout/orders/${commande}`, { method: "GET" })).json;
  }
  return o ? etatDeCommande(o, devise) : null;
}
