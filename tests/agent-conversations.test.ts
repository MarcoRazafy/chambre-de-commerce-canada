import { describe, expect, it } from "vitest";
import { FIL_MAX, lireEtatConversation, MESSAGES_MAX, quandConversation, titreConversation, type BulleAgent } from "@/lib/agent/base";

const moi = (texte: string): BulleAgent => ({ type: "moi", texte });

describe("conversations gardées de l’assistant", () => {
  it("le titre est la première demande, sur une ligne et raccourcie", () => {
    expect(titreConversation([])).toBeNull();
    expect(titreConversation([{ type: "texte", texte: "Bonjour" }])).toBeNull();
    expect(titreConversation([{ type: "texte", texte: "Bonjour" }, moi("  Qui est en retard\n de paiement ? "), moi("Autre")])).toBe("Qui est en retard de paiement ?");
    const long = titreConversation([moi("a".repeat(200))]);
    expect(long).toHaveLength(60);
    expect(long?.endsWith("…")).toBe(true);
  });

  it("relit une conversation bien formée", () => {
    const etat = {
      messages: [{ role: "user", content: "x" }],
      fil: [
        moi("Créer un événement"),
        { type: "proposition", toolUseId: "t1", resume: "Créer l’événement « Essai »", etat: "confirmee" },
        { type: "resultat", ok: true, message: "Événement créé.", lien: "/admin/evenements/abc123" },
        { type: "erreur", texte: "Connexion perdue." },
      ],
    };
    expect(lireEtatConversation(etat)).toEqual(etat);
    expect(lireEtatConversation({ ...etat, autre: 1 })).toEqual(etat);
  });

  it("refuse ce qui n’a pas la bonne forme ou dépasse les limites", () => {
    expect(lireEtatConversation(null)).toBeNull();
    expect(lireEtatConversation("texte")).toBeNull();
    expect(lireEtatConversation({ messages: [], fil: "non" })).toBeNull();
    expect(lireEtatConversation({ messages: [], fil: [{ type: "inconnu", texte: "x" }] })).toBeNull();
    expect(lireEtatConversation({ messages: [], fil: [{ type: "moi", texte: 3 }] })).toBeNull();
    expect(lireEtatConversation({ messages: [], fil: [{ type: "proposition", toolUseId: "t", resume: "r", etat: "autre" }] })).toBeNull();
    expect(lireEtatConversation({ messages: [], fil: [{ type: "resultat", ok: "oui", message: "m" }] })).toBeNull();
    expect(lireEtatConversation({ messages: [], fil: Array.from({ length: FIL_MAX + 1 }, () => moi("x")) })).toBeNull();
    expect(lireEtatConversation({ messages: Array.from({ length: MESSAGES_MAX + 100 }, () => ({})), fil: [] })).toBeNull();
  });

  it("date d’une conversation : l’heure aujourd’hui, « Hier », puis le jour", () => {
    const maintenant = new Date(2026, 11, 17, 15, 0);
    expect(quandConversation(new Date(2026, 11, 17, 9, 5).toISOString(), maintenant)).toBe("09:05");
    expect(quandConversation(new Date(2026, 11, 16, 23, 0).toISOString(), maintenant)).toBe("Hier");
    expect(quandConversation(new Date(2026, 11, 12, 10, 0).toISOString(), maintenant)).toBe("12 déc.");
    expect(quandConversation(new Date(2025, 5, 3, 10, 0).toISOString(), maintenant)).toMatch(/^3 juin 2025$/);
    expect(quandConversation("pas une date", maintenant)).toBe("");
  });
});
