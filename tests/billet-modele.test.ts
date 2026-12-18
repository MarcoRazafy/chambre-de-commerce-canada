import { describe, expect, it } from "vitest";
import { billetParDefaut, blocBillets } from "@/lib/billet-modele";
import { lireDoc } from "@/lib/lettre-blocs";

describe("courriel des billets", () => {
  it("la lettre de départ survit à l’enregistrement", () => {
    const d = billetParDefaut();
    expect(lireDoc(JSON.stringify(d))?.sections.map((s) => s.type)).toEqual(["logo", "bandeau", "texte", "reseaux", "pied"]);
  });

  it("ajoute un QR code par participant et le bouton, sans laisser passer de HTML", () => {
    const h = blocBillets([{ nom: "Noro <b>", code: "EV-1" }, { nom: "", code: "EV-1-2" }], "https://exemple.mg/b?a=1&c=2", "#ad0707");
    expect(h).toContain('src="cid:qr-EV-1"');
    expect(h).toContain('src="cid:qr-EV-1-2"');
    expect(h).toContain("Noro &lt;b&gt; · EV-1");
    expect(h).toContain("Voir les billets");
    expect(h).toContain("a=1&amp;c=2");
  });

  it("sans lien, pas de bouton", () => {
    expect(blocBillets([{ nom: "Noro", code: "EV-1" }], undefined, "#ad0707")).not.toContain("Voir mon billet");
  });
});
