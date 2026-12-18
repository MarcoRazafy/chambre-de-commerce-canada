import { describe, expect, it } from "vitest";
import { regrouperEnAttente } from "@/lib/inscriptions-en-attente";
import type { Participant } from "@/lib/queries-admin";

const personne = (p: Partial<Participant>): Participant => ({
  id: "1", nom: "Personne", entreprise: "Société", email: "a@exemple.test", telephone: null, fonction: null,
  statut: "a_valider", billetId: null, billetNom: "Standard", montant: 25, code: "CC-AAAA",
  creeLe: "2027-01-01T10:00:00.000Z", origine: "public", ...p,
});

describe("inscriptions en attente de paiement", () => {
  it("réunit les participants d'une inscription et additionne les montants", () => {
    const [g, ...reste] = regrouperEnAttente([
      personne({ id: "2", nom: "B", code: "CC-AAAA-2", billetNom: "VIP", montant: 75 }),
      personne({ id: "1", nom: "A" }),
      personne({ id: "3", nom: "Déjà validée", statut: "confirme", code: "CC-BBBB" }),
    ]);
    expect(reste).toHaveLength(0);
    expect(g.personnes.map((p) => p.nom)).toEqual(["A", "B"]);
    expect(g.montant).toBe(100);
    expect(g.billets).toEqual(["Standard", "VIP"]);
    expect(g.code).toBe("CC-AAAA");
  });

  it("garde à part les personnes sans code", () => {
    expect(regrouperEnAttente([personne({ id: "1", code: null }), personne({ id: "2", code: null })])).toHaveLength(2);
  });
});
