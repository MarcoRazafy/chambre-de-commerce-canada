import { describe, expect, it } from "vitest";
import { lireBilletsSaisis, placesRestantes, prixBillet, prixLePlusBas } from "@/lib/billets-evenement";

const saisie = (lignes: [string, string, string, string][], liste = "membres") => {
  const fd = new FormData();
  for (const [id, nom, prix, places] of lignes) {
    fd.append(`billetId-${liste}`, id);
    fd.append(`billetNom-${liste}`, nom);
    fd.append(`billetPrix-${liste}`, prix);
    fd.append(`billetPlaces-${liste}`, places);
  }
  return fd;
};

describe("billets d’un événement", () => {
  it("lit les billets : 0 $ = gratuit, places vides = sans limite, ids gardés", () => {
    expect(lireBilletsSaisis(saisie([["b1", " Standard ", "0", ""], ["", "VIP", "40", "20"]]), "membres")).toEqual([
      { id: "b1", nom: "Standard", prix: 0, places: null, ordre: 0 },
      { id: null, nom: "VIP", prix: 40, places: 20, ordre: 1 },
    ]);
  });

  it("refuse un billet sans nom, un prix négatif, des places à 0 ou deux noms identiques", () => {
    expect(lireBilletsSaisis(saisie([["", "", "10", ""]]), "membres")).toMatch(/Donnez un nom/);
    expect(lireBilletsSaisis(saisie([["", "VIP", "-5", ""]]), "membres")).toMatch(/prix du billet « VIP »/);
    expect(lireBilletsSaisis(saisie([["", "VIP", "5", "0"]]), "membres")).toMatch(/nombre de places/);
    expect(lireBilletsSaisis(saisie([["", "VIP", "5", ""], ["", "vip", "9", ""]]), "membres")).toMatch(/même nom/);
    expect(lireBilletsSaisis(new FormData(), "public")).toBe("Ajoutez au moins un billet du public.");
  });

  it("places restantes, prix le plus bas et libellé du prix", () => {
    expect(placesRestantes({ places: 20 }, 18)).toBe(2);
    expect(placesRestantes({ places: 5 }, 9)).toBe(0);
    expect(placesRestantes({ places: null }, 300)).toBeNull();
    expect(prixLePlusBas([{ prix: 40 }, { prix: 15 }])).toBe(15);
    expect(prixBillet(0)).toBe("Gratuit");
    expect(prixBillet(75)).toBe("75 $");
  });
});
