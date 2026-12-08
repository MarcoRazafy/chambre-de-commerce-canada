import { describe, expect, it } from "vitest";
import { cumulParMois, derniersMois, encaisseEntre, graduations, moisEnCoursEtPrecedent, tauxEncaissement, variation } from "@/lib/stats-gm";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const maintenant = new Date("2026-12-08T15:00:00Z");

describe("mois du tableau de bord", () => {
  it("donne les douze derniers mois, le mois en cours en dernier, à cheval sur l'année", () => {
    const mois = derniersMois(maintenant, 12);
    expect(mois).toHaveLength(12);
    expect(mois[0].debut).toEqual(d("2026-01-01"));
    expect(mois[11].debut).toEqual(d("2026-12-01"));
    expect(mois[11].fin).toEqual(d("2027-01-01"));
    expect(derniersMois(d("2026-02-15"), 3).map((m) => m.debut)).toEqual([d("2025-12-01"), d("2026-01-01"), d("2026-02-01")]);
  });
});

describe("encaissements", () => {
  const payees = [
    { sousTotal: 100, payeeLe: d("2026-11-01") },
    { sousTotal: 50, payeeLe: d("2026-11-20") },
    { sousTotal: 120, payeeLe: d("2026-12-01") },
    { sousTotal: 999, payeeLe: null },
  ];
  const avoirs = [{ sousTotal: 30, date: d("2026-11-25") }];

  it("compte le hors-taxes payé dans la période, avoirs déduits", () => {
    expect(encaisseEntre(d("2026-11-01"), d("2026-12-01"), payees, avoirs)).toBe(120);
    expect(encaisseEntre(d("2026-12-01"), d("2027-01-01"), payees, avoirs)).toBe(120);
  });

  it("compare le mois en cours à la même durée du mois précédent", () => {
    const r = moisEnCoursEtPrecedent(derniersMois(maintenant, 12), maintenant, payees, avoirs);
    expect(r.actuel).toBe(120);
    expect(r.precedent).toBe(100);
    expect(r.jusquAu.toISOString().slice(0, 10)).toBe("2026-11-08");
  });

  it("la variation est relative, et absente sans point de comparaison", () => {
    expect(variation(120, 100)).toBeCloseTo(0.2);
    expect(variation(80, 100)).toBeCloseTo(-0.2);
    expect(variation(50, 0)).toBeNull();
  });

  it("le taux d'encaissement rapporte le payé au facturé", () => {
    expect(tauxEncaissement([{ total: 100, payeeLe: d("2026-11-02") }, { total: 100, payeeLe: null }])).toBe(0.5);
    expect(tauxEncaissement([])).toBeNull();
  });
});

describe("croissance et axes", () => {
  it("compte les Chambres existant à la fin de chaque mois", () => {
    const mois = derniersMois(maintenant, 3);
    expect(cumulParMois(mois, [d("2026-09-15"), d("2026-11-12"), d("2026-11-20"), d("2026-12-02")])).toEqual([1, 3, 4]);
  });

  it("gradue l'axe en valeurs rondes qui couvrent le maximum", () => {
    expect(graduations(304.68)).toEqual([0, 100, 200, 300, 400]);
    expect(graduations(1840)).toEqual([0, 500, 1000, 1500, 2000]);
    expect(graduations(90)).toEqual([0, 25, 50, 75, 100]);
    expect(graduations(0)).toEqual([0, 25, 50, 75, 100]);
  });
});
