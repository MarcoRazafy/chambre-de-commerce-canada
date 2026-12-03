import { describe, expect, it } from "vitest";
import { descriptionApercu, liensReseaux, messageCourt, messagePartage, quandPartage, tarifPartage, type InfosPartage } from "@/lib/partage-evenement";

const gala: InfosPartage = { titre: "Soirée de gala", date: "2027-01-15", debut: "18:00", fin: "22:30", lieu: "Salle des fêtes", heure: "heure de l’Est (Montréal)", tarif: "Billets dès 25 $ · gratuit pour les membres" };

describe("partage d’un événement", () => {
  it("date lisible, avec ou sans heures", () => {
    expect(quandPartage(gala)).toBe("Vendredi 15 janvier 2027, 18:00 – 22:30");
    expect(quandPartage({ date: "2027-01-15", debut: null, fin: null })).toBe("Vendredi 15 janvier 2027");
  });

  it("tarif résumé à partir des billets", () => {
    expect(tarifPartage([{ prix: 0 }])).toBe("Gratuit");
    expect(tarifPartage([{ prix: 25 }])).toBe("25 $");
    expect(tarifPartage([{ prix: 25 }, { prix: 75 }], [{ prix: 0 }])).toBe("Billets dès 25 $ · gratuit pour les membres");
    expect(tarifPartage([])).toBeNull();
  });

  it("message complet, version courte et aperçu", () => {
    expect(messagePartage(gala, "https://x.ca/e")).toBe(
      "Soirée de gala\n📅 Vendredi 15 janvier 2027, 18:00 – 22:30 · heure de l’Est (Montréal)\n📍 Salle des fêtes\n🎟️ Billets dès 25 $ · gratuit pour les membres\nInscription : https://x.ca/e",
    );
    expect(messageCourt(gala)).toBe("Soirée de gala · 15 janv. 2027 · Salle des fêtes");
    expect(descriptionApercu(gala, "Dîner,  musique.")).toBe("Vendredi 15 janvier 2027, 18:00 – 22:30 · Salle des fêtes · Billets dès 25 $ · gratuit pour les membres. Dîner, musique.");
  });

  it("liens des réseaux", () => {
    const l = liensReseaux("Gala", "Salut", "Gala · 15 janv.", "https://x.ca/e?a=1");
    expect(l.linkedin).toBe("https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fx.ca%2Fe%3Fa%3D1");
    expect(l.facebook).toContain("sharer.php?u=https%3A%2F%2Fx.ca");
    expect(l.whatsapp).toBe("https://wa.me/?text=Salut");
    expect(l.email).toBe("mailto:?subject=Gala&body=Salut");
  });
});
