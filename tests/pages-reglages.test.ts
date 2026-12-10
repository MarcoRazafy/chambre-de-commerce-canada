import { describe, expect, it } from "vitest";
import { pageDeLAncienOnglet } from "@/lib/pages-reglages";

describe("anciens onglets de /admin/parametres", () => {
  it("envoie chaque onglet vers sa nouvelle page", () => {
    expect(pageDeLAncienOnglet({ onglet: "couleurs" })).toBe("/admin/entreprise?onglet=identite");
    expect(pageDeLAncienOnglet({ onglet: "reseaux" })).toBe("/admin/entreprise#reseaux");
    expect(pageDeLAncienOnglet({ onglet: "cotisations" })).toBe("/admin/rappels#delais");
    expect(pageDeLAncienOnglet({ onglet: "paiements" })).toBe("/admin/passerelles");
    expect(pageDeLAncienOnglet({ onglet: "formules" })).toBe("/admin/entreprise?onglet=formules");
  });

  it("garde le retour de Stripe et le message", () => {
    expect(pageDeLAncienOnglet({ onglet: "paiements", stripe: "reprendre" })).toBe("/admin/passerelles?stripe=reprendre");
    expect(pageDeLAncienOnglet({ onglet: "paiements", msg: "Compte Stripe connecté", ton: "erreur" })).toBe(
      "/admin/passerelles?msg=Compte+Stripe+connect%C3%A9&ton=erreur",
    );
  });

  it("laisse la page des courriels pour le reste", () => {
    expect(pageDeLAncienOnglet({})).toBeNull();
    expect(pageDeLAncienOnglet({ onglet: "courriels" })).toBeNull();
    expect(pageDeLAncienOnglet({ onglet: "toString" })).toBeNull();
    expect(pageDeLAncienOnglet({ onglet: ["paiements"] })).toBeNull();
  });
});
