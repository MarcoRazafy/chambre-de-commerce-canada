import { describe, expect, it } from "vitest";
import { couleursPages, stylePagePublique } from "@/lib/couleurs-evenement";

const vide = { haut: null, pied: null, pied2: null };

describe("couleurs de la page publique d'un événement", () => {
  it("par défaut : barre bleu nuit, pied de page en dégradé, textes clairs", () => {
    const s = stylePagePublique(null, vide);
    expect(s.fondHaut).toContain("#0f1d2c");
    expect(s.fondPied).toMatch(/^linear-gradient\(100deg,#a3122a.*#007140 100%\)$/);
    expect(s.hautSombre).toBe(true);
    expect(s.piedSombre).toBe(true);
    expect(s.boutonClair).toBe(false);
  });

  it("reprend les couleurs de la Chambre quand l'événement n'en a pas", () => {
    const s = stylePagePublique(vide, { haut: "#052e16", pied: "#065f46", pied2: "#022c22" });
    expect(s.fondHaut).toBe("#052e16");
    expect(s.fondPied).toBe("linear-gradient(100deg,#065f46 0%,#022c22 100%)");
  });

  it("les couleurs de l'événement passent avant celles de la Chambre", () => {
    const s = stylePagePublique({ haut: "#ffffff", pied: "#f1f4f7", pied2: null }, { haut: "#052e16", pied: "#065f46", pied2: "#022c22" });
    expect(s.fondHaut).toBe("#ffffff");
    expect(s.hautSombre).toBe(false);
    expect(s.fondPied).toBe("#f1f4f7");
    expect(s.piedSombre).toBe(false);
  });

  it("bouton blanc quand la barre est trop proche du rouge du bouton", () => {
    expect(stylePagePublique({ haut: "#1d4ed8", pied: null, pied2: null }, vide).boutonClair).toBe(true);
    expect(stylePagePublique({ haut: "#0f1d2c", pied: null, pied2: null }, vide).boutonClair).toBe(false);
  });

  it("thème par défaut : aucune variable, bouton rouge", () => {
    const s = stylePagePublique(null, vide);
    expect(s.vars).toEqual({});
    expect(s.bouton).toBe("#ad0707");
  });

  it("couleur principale de la Chambre : boutons, liens, date des cartes et vert CanCham la suivent", () => {
    const s = stylePagePublique(null, { ...vide, principale: "#047857" });
    expect(s.bouton).toBe("#047857");
    expect(s.vars["--accent"]).toBe("#047857");
    expect(s.vars["--marque-rouge"]).toBe("#047857");
    expect(s.vars["--marque-vert"]).toBe("#047857");
    expect(s.vars["--bouton-rouge"]).toContain("#047857");
  });

  it("bouton blanc quand la barre est trop proche de la couleur principale", () => {
    expect(stylePagePublique({ haut: "#065f46", pied: null, pied2: null }, { ...vide, principale: "#047857" }).boutonClair).toBe(true);
  });

  it("ignore une couleur invalide", () => {
    expect(stylePagePublique({ haut: "rouge", pied: "", pied2: "" }, vide).fondHaut).toContain("#0f1d2c");
  });
});

describe("réglages des pages publiques", () => {
  const espaces = { couleurPrincipale: "#1d4ed8", couleurHaut: "#0f172a", couleurLaterale: "#1e3a8a", couleurLaterale2: "#0b1120" };

  it("rien de réglé : l'apparence d'origine, sur fond blanc", () => {
    expect(couleursPages(null)).toEqual({ haut: null, pied: null, pied2: null, principale: null, fond: null });
    expect(stylePagePublique(null, couleursPages(null)).fondPage).toBeNull();
  });

  it("un champ vide suit les espaces", () => {
    expect(couleursPages({ ...espaces, couleurEvenementHaut: "", couleurEvenementBouton: null })).toEqual({ haut: "#0f172a", pied: "#1e3a8a", pied2: "#0b1120", principale: "#1d4ed8", fond: null });
  });

  it("leurs couleurs passent avant celles des espaces", () => {
    const c = couleursPages({ ...espaces, couleurEvenementHaut: "#052e16", couleurEvenementPied: "#065f46", couleurEvenementPied2: "", couleurEvenementBouton: "#047857", couleurEvenementFond: "#f5f0e8" });
    expect(c).toEqual({ haut: "#052e16", pied: "#065f46", pied2: null, principale: "#047857", fond: "#f5f0e8" });
  });

  it("les couleurs d'origine choisies rendent l'apparence d'origine, même si les espaces en ont d'autres", () => {
    const c = couleursPages({ ...espaces, couleurEvenementHaut: "#0f1d2c", couleurEvenementPied: "#a3122a", couleurEvenementPied2: "#007140", couleurEvenementBouton: "#ad0707" });
    expect(stylePagePublique(null, c)).toEqual(stylePagePublique(null, null));
  });

  it("fond : blanc choisi ou vide, pas de fond ; sinon, textes blancs sur une couleur foncée seulement", () => {
    expect(stylePagePublique(null, couleursPages({ couleurEvenementFond: "#ffffff" })).fondPage).toBeNull();
    expect(stylePagePublique(null, couleursPages({ couleurEvenementFond: "#f5f0e8" })).fondPage).toEqual({ couleur: "#f5f0e8", sombre: false });
    expect(stylePagePublique(null, couleursPages({ couleurEvenementFond: "#0f172a" })).fondPage).toEqual({ couleur: "#0f172a", sombre: true });
    expect(stylePagePublique(null, couleursPages({ couleurEvenementFond: "red" })).fondPage).toBeNull();
  });
});
