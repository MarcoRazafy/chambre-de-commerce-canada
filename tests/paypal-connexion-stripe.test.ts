import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const coordonnees: { paypalClientId: string; paypalSecret: string; paypalEnv: string } = { paypalClientId: "", paypalSecret: "", paypalEnv: "live" };

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  prisma: { coordonneesPaiement: { findFirst: async () => coordonnees } },
  prismaSysteme: {},
}));
vi.mock("@/lib/courriel", () => ({ ADRESSE_PLATEFORME: "https://plateforme.test" }));
vi.mock("@/lib/adresse-chambre", () => ({ adresseSitePlateforme: () => "https://plateforme.test" }));
vi.mock("@/lib/stripe", () => ({ stripe: () => ({}) }));
vi.mock("@/lib/encaissement-stripe", () => ({ majCompteStripe: async () => true }));

import { chiffrer, dechiffrer } from "@/lib/secret-chiffre";
import { conclureCommandePaypal, corpsCommande, devisePaypal, etatDeCommande, verifierClesPaypal } from "@/lib/paypal";
import { avecMessage, lireBillet, memeEtat, scellerBillet, urlAutorisationStripe } from "@/lib/connexion-stripe";

describe("secret chiffré", () => {
  it("se relit, et refuse une valeur altérée", () => {
    const s = chiffrer("mon-secret-paypal");
    expect(s).not.toContain("mon-secret");
    expect(dechiffrer(s)).toBe("mon-secret-paypal");
    const [v, iv, tag, d] = s.split(".");
    expect(dechiffrer([v, iv, tag, `${d.slice(0, -2)}AA`].join("."))).toBeNull();
    expect(dechiffrer("n'importe quoi")).toBeNull();
  });
});

describe("commande PayPal", () => {
  it("porte la référence, le montant à deux décimales et les adresses de retour", () => {
    const c = corpsCommande({ reference: "CC-2026-ABC", montant: 150, devise: "cad", libelle: "Facture F-1", marque: "Ma Chambre", retour: "https://x/r", annulation: "https://x/a", email: "m@x.ca" });
    expect(c.purchase_units[0]).toMatchObject({ custom_id: "CC-2026-ABC", amount: { currency_code: "CAD", value: "150.00" } });
    expect(c.payment_source.paypal.experience_context).toMatchObject({ return_url: "https://x/r", cancel_url: "https://x/a", user_action: "PAY_NOW" });
    expect(c.payment_source.paypal.email_address).toBe("m@x.ca");
  });

  it("n'accepte pas l'Ariary", () => {
    expect(devisePaypal("MGA")).toBe(false);
    expect(devisePaypal("CAD")).toBe(true);
  });

  it("lit l'issue d'une commande", () => {
    const unite = (status: string, value = "150.00", currency_code = "CAD") => ({
      status: "COMPLETED",
      purchase_units: [{ custom_id: "CC-1", payments: { captures: [{ id: "CAP1", status, amount: { currency_code, value } }] } }],
    });
    expect(etatDeCommande(unite("COMPLETED"), "CAD")).toEqual({ reference: "CC-1", reussi: true, echoue: false, montant: 150, transaction: "CAP1" });
    expect(etatDeCommande(unite("COMPLETED", "150.00", "USD"), "CAD")?.montant).toBe(-1);
    expect(etatDeCommande(unite("DECLINED"), "CAD")).toMatchObject({ reussi: false, echoue: true });
    expect(etatDeCommande(unite("PENDING"), "CAD")).toBeNull();
    expect(etatDeCommande({ status: "APPROVED", purchase_units: [{ custom_id: "CC-1" }] }, "CAD")).toBeNull();
  });
});

describe("échanges avec PayPal", () => {
  const appels: { url: string; method: string }[] = [];
  beforeEach(() => {
    appels.length = 0;
    coordonnees.paypalClientId = "client-id-de-test-0123456789";
    coordonnees.paypalSecret = chiffrer("secret-de-test-0123456789");
    coordonnees.paypalEnv = "sandbox";
  });
  afterEach(() => vi.unstubAllGlobals());

  it("encaisse une commande approuvée au retour", async () => {
    vi.stubGlobal("fetch", async (url: string, init: { method: string }) => {
      appels.push({ url, method: init.method });
      if (url.endsWith("/v1/oauth2/token")) return Response.json({ access_token: "jeton", expires_in: 3600 });
      if (url.endsWith("/capture")) {
        return Response.json({ id: "ORDRE1", status: "COMPLETED", purchase_units: [{ custom_id: "CC-9", payments: { captures: [{ id: "CAP9", status: "COMPLETED", amount: { currency_code: "CAD", value: "62.50" } }] } }] }, { status: 201 });
      }
      return Response.json({ id: "ORDRE1", status: "APPROVED", purchase_units: [{ custom_id: "CC-9" }] });
    });
    const etat = await conclureCommandePaypal("ORDRE1", "CAD");
    expect(etat).toEqual({ reference: "CC-9", reussi: true, echoue: false, montant: 62.5, transaction: "CAP9" });
    expect(appels.every((a) => a.url.startsWith("https://api-m.sandbox.paypal.com"))).toBe(true);
    expect(appels.filter((a) => a.url.endsWith("/capture"))).toHaveLength(1);
  });

  it("ne capture pas une commande que le membre n'a pas approuvée", async () => {
    vi.stubGlobal("fetch", async (url: string, init: { method: string }) => {
      appels.push({ url, method: init.method });
      if (url.endsWith("/v1/oauth2/token")) return Response.json({ access_token: "jeton", expires_in: 3600 });
      return Response.json({ id: "ORDRE2", status: "PAYER_ACTION_REQUIRED", purchase_units: [{ custom_id: "CC-9" }] });
    });
    expect(await conclureCommandePaypal("ORDRE2", "CAD")).toBeNull();
    expect(appels.some((a) => a.url.endsWith("/capture"))).toBe(false);
  });

  it("reconnaît des clés de test, et refuse des clés inconnues", async () => {
    vi.stubGlobal("fetch", async (url: string) =>
      url.startsWith("https://api-m.sandbox.paypal.com") ? Response.json({ access_token: "t", expires_in: 3600 }) : new Response("{}", { status: 401 }),
    );
    expect(await verifierClesPaypal("autre-client-id-0123456789", "autre-secret-0123456789")).toBe("sandbox");
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 401 }));
    expect(await verifierClesPaypal("faux-client-id-0123456789", "faux-secret-0123456789")).toBeNull();
    expect(await verifierClesPaypal("autre-client-id-0123456789", "mauvais-secret-0123456789")).toBeNull();
  });
});

describe("connexion d'un compte Stripe", () => {
  const billet = { chambreId: "ch1", retour: "https://ch1.test/admin/parametres?onglet=paiements", expire: Date.now() + 60_000 };

  it("relit un billet signé, refuse un billet altéré ou expiré", () => {
    const b = scellerBillet(billet);
    expect(lireBillet(b)).toEqual(billet);
    expect(lireBillet(`${b}x`)).toBeNull();
    expect(lireBillet(scellerBillet({ ...billet, expire: Date.now() - 1 }))).toBeNull();
    expect(lireBillet(scellerBillet({ ...billet, retour: "javascript:alert(1)" }))).toBeNull();
  });

  it("lie l'état renvoyé par Stripe au billet", () => {
    const b = scellerBillet(billet);
    const url = new URL(urlAutorisationStripe("ca_test", b, { nom: "Ma Chambre", email: "admin@ch1.test" }));
    expect(url.origin + url.pathname).toBe("https://connect.stripe.com/oauth/authorize");
    expect(url.searchParams.get("client_id")).toBe("ca_test");
    expect(url.searchParams.get("scope")).toBe("read_write");
    expect(url.searchParams.get("redirect_uri")).toBe("https://plateforme.test/api/paiements/stripe/connexion");
    expect(url.searchParams.get("stripe_user[business_name]")).toBe("Ma Chambre");
    expect(memeEtat(b, url.searchParams.get("state"))).toBe(true);
    expect(memeEtat(scellerBillet({ ...billet, chambreId: "ch2" }), url.searchParams.get("state"))).toBe(false);
    expect(memeEtat(b, null)).toBe(false);
  });

  it("ajoute le message à l'adresse de retour", () => {
    const u = new URL(avecMessage(billet.retour, "Compte Stripe connecté"));
    expect(u.searchParams.get("onglet")).toBe("paiements");
    expect(u.searchParams.get("msg")).toBe("Compte Stripe connecté");
    expect(u.searchParams.has("ton")).toBe(false);
    expect(new URL(avecMessage(billet.retour, "Non", true)).searchParams.get("ton")).toBe("erreur");
  });
});
