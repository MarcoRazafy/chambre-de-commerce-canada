import { afterEach, describe, expect, it, vi } from "vitest";
import { couleurRetenue } from "@/components/CouleurHorsLigne";

const stockage = (valeur: string | null) => vi.stubGlobal("localStorage", { getItem: () => valeur });

describe("couleur retenue par le navigateur (page hors ligne, page d'erreur générale)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("rend la couleur principale retenue lors de la dernière visite", () => {
    stockage(JSON.stringify({ couleur: "#1d4ed8" }));
    expect(couleurRetenue()).toBe("#1d4ed8");
  });

  it("rien de retenu, valeur abîmée ou stockage indisponible : rien (la page garde le rouge)", () => {
    stockage(null);
    expect(couleurRetenue()).toBeNull();
    stockage(JSON.stringify({ couleur: "red;}body{display:none" }));
    expect(couleurRetenue()).toBeNull();
    stockage("{pas du json");
    expect(couleurRetenue()).toBeNull();
    vi.stubGlobal("localStorage", undefined);
    expect(couleurRetenue()).toBeNull();
  });
});
