import { describe, expect, it } from "vitest";
import { BLANC, contraste, couleur, cssCouleurs, degradeBouton, nuance, tropClaire } from "@/lib/couleurs";

const VIDE = { principale: null, laterale: null, laterale2: null, haut: null, connexion: null };

describe("couleurs d'une Chambre", () => {
  it("n'accepte que « #rrggbb » (rien d'autre ne passe dans le CSS)", () => {
    expect(couleur("#0F1D2C")).toBe("#0f1d2c");
    for (const x of ["red", "#fff", "#0f1d2c;}body{display:none", "url(x)", "", null]) expect(couleur(x)).toBeNull();
  });

  it("éclaircit et assombrit", () => {
    expect(nuance("#808080", 1)).toBe("#ffffff");
    expect(nuance("#808080", -1)).toBe("#000000");
    expect(nuance("#000000", 0.5)).toBe("#808080");
  });

  it("repère les couleurs trop claires pour un texte blanc", () => {
    expect(tropClaire("#ffffff")).toBe(true);
    expect(tropClaire("#f1f5f9")).toBe(true);
    expect(tropClaire("#0f1d2c")).toBe(false);
    expect(tropClaire("#ad0707")).toBe(false);
  });

  it("rien de réglé : aucun CSS", () => {
    expect(cssCouleurs(VIDE)).toBe("");
  });

  it("pose seulement les variables réglées, sur les espaces de la Chambre", () => {
    const css = cssCouleurs({ ...VIDE, principale: "#1d4ed8", laterale: "#111111", laterale2: "#333333", haut: "#222222" });
    expect(css.startsWith("html :is(.espace-admin,.espace-membre,.cadre-auth){")).toBe(true);
    expect(css).toContain("--accent:#1d4ed8");
    expect(css).toContain("--marque-rouge:#1d4ed8");
    expect(css).toContain("--laterale:linear-gradient(180deg,#111111 0%,#333333 100%)");
    expect(css).toContain("--superieure:#222222");
    expect(css).not.toContain("--connexion");
  });

  it("une valeur malveillante est ignorée", () => {
    expect(cssCouleurs({ ...VIDE, principale: "#000000}body{background:red" })).toBe("");
  });

  it("page de connexion : fond, texte choisi, ou blanc sur un fond foncé ; les surfaces blanches gardent un texte foncé", () => {
    const fonce = cssCouleurs({ ...VIDE, fondConnexion: "#0b2545" });
    expect(fonce).toContain("html .cadre-auth{background:#0b2545;--fond-connexion:#0b2545}");
    expect(fonce).toContain(".colonne-connexion{--text:#ffffff");
    expect(fonce).toContain(".champ-auth,.champ-auth-cadre){--text:#16202b");
    expect(cssCouleurs({ ...VIDE, fondConnexion: "#ffffff" })).not.toContain("--text:");
    expect(cssCouleurs({ ...VIDE, texteConnexion: "#0b2545" })).toContain(".colonne-connexion{--text:#0b2545");
  });

  it("connexion et adhésion : le vert CanCham (liens, champ actif, liseré, mots sur la couverture) suit la couleur principale", () => {
    const css = cssCouleurs({ ...VIDE, principale: "#1d4ed8" });
    expect(css).toContain("html .cadre-auth{--marque-vert:#1d4ed8}");
    expect(css).toMatch(/html \.cadre-auth \.sur-couverture :is\(\.saillant,\.saillant-vert\)\{color:#[0-9a-f]{6}\}/);
    expect(css).not.toMatch(/:is\(\.espace-admin,\.espace-membre,\.cadre-auth\)\{[^}]*--marque-vert/);
    expect(cssCouleurs({ ...VIDE, laterale: "#123456" })).not.toContain("--marque-vert");
  });

  it("équipe, membre, connexion : liserés, traits de cartes et icônes au survol suivent la couleur principale", () => {
    const css = cssCouleurs({ ...VIDE, principale: "#1d4ed8" });
    const espaces = css.match(/:is\(\.espace-admin,\.espace-membre,\.cadre-auth\)\{([^}]*)\}/)?.[1] ?? "";
    expect(espaces).toContain("--marque-degrade:linear-gradient(90deg,#1d4ed8,");
    expect(espaces).toContain("--deco-vert:#1d4ed8");
    expect(espaces).not.toContain("--marque-vert");
  });

  it("couvertures par défaut et barre du haut unie (pastille des notifications, conversation sélectionnée)", () => {
    const css = cssCouleurs({ ...VIDE, principale: "#1d4ed8", haut: "#222222" });
    expect(css).toContain("--couverture:linear-gradient(120deg,");
    expect(css).toContain("--couverture-voile:linear-gradient(135deg,#1d4ed86b 0%");
    expect(css).toContain("--superieure-uni:#222222");
    expect(cssCouleurs({ ...VIDE, principale: "#1d4ed8" })).not.toContain("--superieure-uni");
  });

  it("boutons : le début plus clair du dégradé garde le texte blanc lisible (4,5) ; rien ne change quand c'est déjà le cas", () => {
    const debut = (d: string) => d.match(/120deg,(#[0-9a-f]{6}) 0%/)![1];
    for (const p of ["#047857", "#c2410c", "#0f766e", "#1d4ed8", "#9f1239", "#6d28d9"]) {
      expect(contraste(debut(degradeBouton(p)), BLANC)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(debut(degradeBouton(p, true)), BLANC)).toBeGreaterThanOrEqual(4.5);
    }
    expect(debut(degradeBouton("#9f1239"))).toBe(nuance("#9f1239", 0.15));
    expect(debut(degradeBouton("#fbbf24"))).toBe("#fbbf24");
  });

  it("barre latérale d'une seule couleur", () => {
    expect(cssCouleurs({ ...VIDE, laterale: "#123456" })).toContain("--laterale:#123456");
  });
});
