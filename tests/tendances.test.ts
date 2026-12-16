import { describe, expect, it } from "vitest";
import { cheminLisse, graduations, moisGlissants, plafond, sommeParMois } from "@/lib/tendances";

describe("graphiques du tableau de bord", () => {
  it("donne les derniers mois, du plus ancien au mois en cours, en passant l’année", () => {
    expect(moisGlissants(6, "2026-12-16").map((m) => m.cle)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    const douze = moisGlissants(12, "2027-02-03");
    expect(douze[0]).toEqual({ cle: "2026-03", libelle: "mars" });
    expect(douze.at(-1)).toEqual({ cle: "2027-02", libelle: "févr." });
    expect(douze.map((m) => m.cle)).toContain("2027-01");
  });

  it("compte ou additionne par mois, sans ce qui sort de la période", () => {
    const mois = moisGlissants(3, "2026-12-16");
    expect(sommeParMois(mois, ["2026-10-01", "2026-10-31", "2026-12-02", "2026-09-30", "2027-01-01"])).toEqual([2, 0, 1]);
    expect(sommeParMois(mois, ["2026-11-20", "2026-11-17", "2026-07-15"], [150, 150, 36])).toEqual([0, 300, 0]);
    expect(sommeParMois(mois, [])).toEqual([0, 0, 0]);
  });

  it("choisit un haut d’axe rond, aux graduations entières", () => {
    expect(plafond(0)).toBe(4);
    expect(plafond(3)).toBe(4);
    expect(plafond(11)).toBe(12);
    expect(plafond(300)).toBe(300);
    expect(plafond(301)).toBe(400);
    expect(plafond(1561)).toBe(1600);
    for (const max of [1, 5, 7, 23, 99, 480, 12_345]) {
      expect(plafond(max)).toBeGreaterThanOrEqual(max);
      expect(graduations(plafond(max)).every(Number.isInteger)).toBe(true);
    }
    expect(graduations(12)).toEqual([0, 3, 6, 9, 12]);
  });

  it("trace une courbe qui passe par chaque point sans descendre sous la base", () => {
    const d = cheminLisse([[0, 170], [50, 20], [100, 170], [150, 170]], 170);
    expect(d.startsWith("M0.0 170.0 C")).toBe(true);
    expect(d).toContain(" 50.0 20.0");
    expect(d.endsWith("150.0 170.0")).toBe(true);
    const ordonnees = [...d.matchAll(/[\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.max(...ordonnees)).toBeLessThanOrEqual(170);
    expect(cheminLisse([], 170)).toBe("");
  });
});
