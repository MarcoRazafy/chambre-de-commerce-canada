import { describe, expect, it } from "vitest";
import { estFonction, FONCTIONS } from "@/lib/fonctions-plateforme";
import { configPlateforme, facturePlateforme, offreGratuite, utilisateursPayants } from "@/lib/plateforme";

const config = (forfait: number, parUtilisateur: number) => ({ ...configPlateforme({}), forfait, parUtilisateur });

describe("facture de l'abonnement selon l'offre de la Chambre", () => {
  it("offre payante : forfait annuel + comptes d'équipe au-delà des comptes offerts, comptés au mois", () => {
    const f = facturePlateforme(6, config(1200, 15), 1, 12);
    expect(f.payants).toBe(5);
    expect(f.offerts).toBe(1);
    expect(f.sousTotal).toBe(2100);
    expect(facturePlateforme(6, config(1200, 15), 2, 12).sousTotal).toBe(1920);
    expect(facturePlateforme(1, config(1200, 15), 3, 12).sousTotal).toBe(1200);
  });

  it("3 mois : le quart de l'année, forfait comme comptes d'équipe", () => {
    const an = facturePlateforme(6, config(150, 15), 1, 12);
    const trimestre = facturePlateforme(6, config(150, 15), 1, 3);
    expect(trimestre).toMatchObject({ mois: 3, forfait: 37.5, equipe: 225, sousTotal: 262.5 });
    expect(trimestre.sousTotal).toBe(an.sousTotal / 4);
  });

  it("offre gratuite : ni forfait ni prix par compte", () => {
    expect(offreGratuite({ forfait: 0, parUtilisateur: 0 })).toBe(true);
    expect(offreGratuite({ forfait: 0, parUtilisateur: 15 })).toBe(false);
    expect(offreGratuite({ forfait: 100, parUtilisateur: 0 })).toBe(false);
    expect(utilisateursPayants(3, 1)).toBe(2);
  });

  it("fonctions qu'une offre peut inclure", () => {
    expect(FONCTIONS.map((f) => f.cle)).toContain("newsletter");
    expect(estFonction("evenements")).toBe(true);
    expect(estFonction("membres")).toBe(false);
  });
});
