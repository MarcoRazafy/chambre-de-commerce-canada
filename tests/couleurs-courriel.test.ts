import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "localhost:3000" }),
}));
const { couleursCourriel, gabarit } = await import("@/lib/courriel");

const { html } = gabarit({ titre: "Bienvenue", paragraphes: ["Bonjour"], bouton: { libelle: "Ouvrir", url: "https://exemple.com" } });

describe("couleurs des e-mails", () => {
  it("thème par défaut : l'e-mail garde ses couleurs", () => {
    expect(couleursCourriel(html, {})).toBe(html);
    expect(couleursCourriel(html, { principale: "rouge", haut: "" })).toBe(html);
  });

  it("couleur principale : liseré et bouton la prennent", () => {
    const out = couleursCourriel(html, { principale: "#047857" });
    expect(out).toContain("background:linear-gradient(90deg,#047857,");
    expect(out).toContain("display:inline-block;background:#047857;");
    expect(out).not.toContain("#ad0707");
  });

  it("barre du haut foncée : l'en-tête la prend ; trop claire : l'en-tête reste bleu nuit", () => {
    expect(couleursCourriel(html, { haut: "#052e16" })).toContain('style="background:#052e16;padding:18px 28px;');
    expect(couleursCourriel(html, { haut: "#f4f6f9" })).toContain('style="background:#0f1d2c;padding:18px 28px;');
  });
});
