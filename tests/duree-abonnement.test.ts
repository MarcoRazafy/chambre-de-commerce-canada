import { describe, expect, it } from "vitest";
import { ajouterMois, dateFactureDue, dureeDe, finPeriode, lireDuree, payantsFacture, prixPeriode, prochaineDateFacture } from "@/lib/plateforme";

describe("abonnement à l'année ou pour 3 mois", () => {
  it("lit la durée choisie : 3 mois, sinon l'année", () => {
    expect(lireDuree("3")).toBe(3);
    expect(lireDuree(12)).toBe(12);
    expect(lireDuree("autre")).toBe(12);
    expect(lireDuree(null)).toBe(12);
    expect(dureeDe(12)).toBe("d’un an");
    expect(dureeDe(3)).toBe("de 3 mois");
  });

  it("3 mois coûtent le quart du prix annuel", () => {
    expect(prixPeriode(150, 3)).toBe(37.5);
    expect(prixPeriode(250, 3)).toBe(62.5);
    expect(prixPeriode(500, 12)).toBe(500);
  });

  it("retrouve les comptes payants d'une facture, mensuelle ou non", () => {
    expect(payantsFacture({ forfait: 37.5, sousTotal: 262.5, parUtilisateur: 15, mois: 3 })).toBe(5);
    expect(payantsFacture({ forfait: 100, sousTotal: 175, parUtilisateur: 15, mois: 1 })).toBe(5);
    expect(payantsFacture({ forfait: 100, sousTotal: 100, parUtilisateur: 0, mois: 12 })).toBe(0);
  });

  it("décale une date de plusieurs mois et donne le dernier jour couvert", () => {
    expect(ajouterMois("2026-12-01", 3)).toBe("2027-03-01");
    expect(ajouterMois("2026-11-15", 12)).toBe("2027-11-15");
    expect(ajouterMois("2027-01-31", 1)).toBe("2027-02-28");
    expect(finPeriode("2026-12-01", 12)).toBe("2027-11-30");
    expect(finPeriode("2026-12-01", 3)).toBe("2027-02-28");
  });

  it("émet la facture suivante à la fin de la période de la dernière", () => {
    const mensuelle = { date: "2026-12-01", mois: 1 };
    expect(dateFactureDue(mensuelle, "2026-12-20", 1, 3)).toBeNull();
    expect(dateFactureDue(mensuelle, "2027-01-01", 1, 3)).toBe("2027-01-01");
    const trimestre = { date: "2027-01-01", mois: 3 };
    expect(dateFactureDue(trimestre, "2027-03-31", 1, 12)).toBeNull();
    expect(dateFactureDue(trimestre, "2027-04-02", 1, 12)).toBe("2027-04-01");
  });

  it("sans facture, ou après une période entière manquée, repart du jour de facturation du mois", () => {
    expect(dateFactureDue(null, "2026-12-10", 1, 12)).toBe("2026-12-01");
    expect(dateFactureDue(null, "2026-12-10", 15, 12)).toBeNull();
    expect(dateFactureDue({ date: "2026-01-01", mois: 3 }, "2026-12-10", 1, 3)).toBe("2026-12-01");
  });

  it("annonce la prochaine facture", () => {
    expect(prochaineDateFacture({ date: "2026-12-01", mois: 12 }, "2026-12-10", 1, 12)).toBe("2027-12-01");
    expect(prochaineDateFacture({ date: "2026-12-01", mois: 1 }, "2026-12-10", 1, 3)).toBe("2027-01-01");
    expect(prochaineDateFacture(null, "2026-12-10", 1, 12)).toBe("2027-01-01");
  });
});
