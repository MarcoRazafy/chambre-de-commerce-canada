import { describe, expect, it } from "vitest";
import { montantsAvoir, numeroAvoir, numeroFactureRefaite, resteACrediter } from "@/lib/plateforme";

const facture = { sousTotal: 130, tps: 6.5, tvq: 12.97, total: 149.47, tauxTps: 5, tauxTvq: 9.975 };

describe("numéros", () => {
  it("la facture refaite prend le numéro suivant du même mois", () => {
    expect(numeroFactureRefaite("PLT-2026-12", [])).toBe("PLT-2026-12-2");
    expect(numeroFactureRefaite("PLT-2026-12", ["PLT-2026-12-2"])).toBe("PLT-2026-12-3");
    expect(numeroFactureRefaite("PLT-2026-12-2", ["PLT-2026-12-2"])).toBe("PLT-2026-12-3");
  });

  it("les avoirs se suivent dans l'année", () => {
    expect(numeroAvoir("2026", 1)).toBe("AV-2026-001");
    expect(numeroAvoir("2026", 12)).toBe("AV-2026-012");
  });
});

describe("montants d'un avoir", () => {
  it("un avoir du total reprend exactement les montants de la facture", () => {
    expect(montantsAvoir(facture, [], 149.47)).toEqual({ sousTotal: 130, tps: 6.5, tvq: 12.97, total: 149.47 });
  });

  it("un avoir partiel répartit le montant TTC selon les taux, au cent près", () => {
    const a = montantsAvoir(facture, [], 50)!;
    expect(a.total).toBe(50);
    expect(a.sousTotal).toBe(43.49);
    expect(a.tps).toBe(2.17);
    expect(Math.round((a.sousTotal + a.tps + a.tvq) * 100) / 100).toBe(50);
  });

  it("le dernier avoir solde le reste, sans écart d'arrondi", () => {
    const premier = montantsAvoir(facture, [], 50)!;
    const reste = resteACrediter(facture, [premier]);
    expect(reste.total).toBe(99.47);
    const dernier = montantsAvoir(facture, [premier], 99.47)!;
    expect(dernier).toEqual(reste);
    expect(resteACrediter(facture, [premier, dernier])).toEqual({ sousTotal: 0, tps: 0, tvq: 0, total: 0 });
  });

  it("refuse un montant nul, négatif ou au-delà du reste", () => {
    expect(montantsAvoir(facture, [], 0)).toBeNull();
    expect(montantsAvoir(facture, [], -5)).toBeNull();
    expect(montantsAvoir(facture, [], 149.48)).toBeNull();
    expect(montantsAvoir(facture, [], Number.NaN)).toBeNull();
  });
});
