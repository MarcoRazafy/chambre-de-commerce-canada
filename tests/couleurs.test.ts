import { describe, expect, it } from "vitest";
import { BLANC, contraste, couleur, cssCouleurs, degradeBouton, fondsLaterale, lisibleSur, nuance, panneauDesEspaces, textesBarres, tropClaire } from "@/lib/couleurs";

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
    expect(css).toContain("--connexion:#111111");
  });

  it("panneau de connexion : sans couleur choisie, il suit le menu (ou la barre du haut si le menu est clair) ; une couleur choisie reste", () => {
    expect(panneauDesEspaces({ laterale: "#123456", haut: "#222222" })).toBe("#123456");
    expect(panneauDesEspaces({ laterale: "#ffffff", haut: "#330608" })).toBe("#330608");
    expect(panneauDesEspaces({ laterale: null, haut: null })).toBeNull();
    expect(cssCouleurs({ ...VIDE, laterale: "#123456", connexion: "#f1f4f7" })).toContain("--connexion:#f1f4f7");
  });

  it("le vert des décors ne reste qu'avec le menu par défaut : un menu ou une barre du haut réglés le passent au rouge du thème", () => {
    expect(cssCouleurs({ ...VIDE, laterale: "#b1151c" })).toContain("--deco-vert:#ad0707");
    expect(cssCouleurs({ ...VIDE, laterale: "#ffffff", haut: "#ffffff" })).toContain("--marque-degrade:linear-gradient(90deg,#ad0707,");
    expect(cssCouleurs({ ...VIDE, fondConnexion: "#0b2545" })).not.toContain("--marque-degrade");
    expect(cssCouleurs({ ...VIDE, principale: "#1d4ed8", laterale: "#111111" })).toContain("--deco-vert:#1d4ed8");
    expect(cssCouleurs({ ...VIDE, fondConnexion: "#0b2545" })).not.toContain("--deco-vert");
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

  it("barres foncées : texte blanc, aucun CSS de texte en plus", () => {
    expect(textesBarres({ ...VIDE })).toEqual({ laterale: BLANC, haut: BLANC });
    const css = cssCouleurs({ ...VIDE, laterale: "#123456", haut: "#0f1d2c" });
    expect(css).not.toContain("--color-white");
  });

  it("barre blanche : le texte prend la couleur sombre du thème (barre du haut foncée, sinon la couleur principale assombrie)", () => {
    expect(textesBarres({ ...VIDE, laterale: "#ffffff", haut: "#1c0a10" }).laterale).toBe("#1c0a10");
    const t = textesBarres({ ...VIDE, principale: "#9f1239", laterale: "#ffffff", haut: "#ffffff" });
    expect(t.laterale).toBe(nuance("#9f1239", -0.6));
    expect(t.haut).toBe(nuance("#9f1239", -0.6));
    expect(contraste(t.laterale, BLANC)).toBeGreaterThanOrEqual(4.5);
  });

  it("barre claire : le blanc du menu prend la couleur du texte, sauf sur la couleur principale ; un trait sépare le menu de la page", () => {
    const css = cssCouleurs({ ...VIDE, laterale: "#ffffff", haut: "#ffffff", texteLaterale: "#334155" });
    expect(css).toContain(".sur-laterale{--color-white:#334155}");
    expect(css).toMatch(/\.sur-superieure\{--color-white:#[0-9a-f]{6}\}/);
    expect(css).toContain(":is(.bg-accent,.entree-menu-actif,.bg-white){--color-white:#fff}");
    expect(css).toContain(".barre-laterale{box-shadow:");
  });

  it("texte choisi : il l'emporte sur le calcul automatique ; dégradé : il doit se lire sur les deux couleurs", () => {
    expect(textesBarres({ ...VIDE, laterale: "#123456", texteLaterale: "#ffcc00" }).laterale).toBe("#ffcc00");
    expect(lisibleSur(fondsLaterale("#ffffff", "#000000"), "#000000")).toBe(false);
    expect(fondsLaterale(null, "#000000")).toEqual(["#a3122a", "#007140"]);
  });
});
