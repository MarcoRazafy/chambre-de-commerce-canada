import { describe, expect, it } from "vitest";
import { normaliserBrouillon } from "@/lib/ia-evenement-base";

describe("brouillon d’événement préparé par l’IA", () => {
  it("garde ce qui est valide et complète les billets", () => {
    const b = normaliserBrouillon({
      titre: "  Afterwork  networking ", date: "2027-02-19", debut: "18:00", fin: "20:30", format: "Présentiel",
      lieu: "Radisson", capacite: 80, description: "Venez échanger.", pourQui: "", ouvertAuPublic: true,
      billetsMembres: [], billetsPublic: [{ nom: "Standard", prix: 25, places: 0 }, { nom: "VIP", prix: 60, places: 15 }],
      programme: [{ heure: "18:00", titre: "Accueil", detail: "" }], manques: ["heure de fin proposée"],
    });
    expect(b).toMatchObject({ titre: "Afterwork networking", date: "2027-02-19", debut: "18:00", fin: "20:30", cap: 80, public: true, pourQui: null });
    expect(b.billets.membres).toEqual([{ id: "", nom: "Standard", prix: 0, places: null, restantes: null }]);
    expect(b.billets.public.map((x) => [x.nom, x.prix, x.places])).toEqual([["Standard", 25, null], ["VIP", 60, 15]]);
    expect(b.manques).toEqual(["heure de fin proposée"]);
  });

  it("écarte les valeurs invalides", () => {
    const b = normaliserBrouillon({ date: "2027-02-30", debut: "25:00", fin: "19:00", format: "Gala", capacite: -3, billetsMembres: [{ nom: "VIP", prix: -10, places: 0 }] });
    expect(b).toMatchObject({ date: "", debut: null, fin: null, format: "Présentiel", cap: 80 });
    expect(b.billets.membres[0]).toMatchObject({ nom: "VIP", prix: 0 });
  });
});
