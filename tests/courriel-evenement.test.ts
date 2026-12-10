import { describe, expect, it, vi } from "vitest";

type Statut = "a_valider" | "confirme" | "present" | "absent";
const PARTICIPANTS: { email: string; nom: string; statut: Statut }[] = [
  { email: "attente@x.mg", nom: "En attente", statut: "a_valider" },
  { email: "inscrit@x.mg", nom: "Inscrit", statut: "confirme" },
  { email: "present@x.mg", nom: "Présent", statut: "present" },
  { email: "PRESENT@x.mg", nom: "Présent bis", statut: "present" },
  { email: "absent@x.mg", nom: "Absent", statut: "absent" },
];

type Filtre = { not?: Statut; in?: Statut[] } | undefined;
const garde = (s: Statut, f: Filtre) => !f || (f.not ? s !== f.not : true) && (f.in ? f.in.includes(s) : true);

vi.mock("@/lib/db", () => ({
  prisma: {
    event: { findUnique: async () => ({ titre: "Soirée" }) },
    attendee: {
      findMany: async ({ where }: { where: { statut?: Filtre } }) => PARTICIPANTS.filter((p) => garde(p.statut, where.statut)),
    },
  },
}));

const { destinataires, lireAudience } = await import("@/lib/newsletter");
const BASE = { statuts: [], etiquettes: [], exclus: [], contacts: "tous" as const, abonnes: false, evenement: "e1" };
const adresses = async (presences?: ("inscrits" | "presents" | "absents")[]) =>
  (await destinataires({ ...BASE, ...(presences ? { presences } : {}) })).map((d) => d.email);

describe("courriel d'un événement : à qui l'envoyer", () => {
  it("Inscrits : tout le monde, à valider et absents compris", async () => {
    expect(await adresses(["inscrits"])).toEqual(["attente@x.mg", "inscrit@x.mg", "present@x.mg", "absent@x.mg"]);
  });

  it("Présents ou Absents seuls, ou les deux ; une fois par adresse", async () => {
    expect(await adresses(["presents"])).toEqual(["present@x.mg"]);
    expect(await adresses(["absents"])).toEqual(["absent@x.mg"]);
    expect(await adresses(["presents", "absents"])).toEqual(["present@x.mg", "absent@x.mg"]);
  });

  it("aucun tag : personne", async () => {
    expect(await adresses([])).toEqual([]);
  });

  it("courriels écrits avant les tags : tout le monde sauf les absents", async () => {
    expect(await adresses()).toEqual(["attente@x.mg", "inscrit@x.mg", "present@x.mg"]);
  });

  it("ne garde que les tags connus", () => {
    expect(lireAudience({ evenement: "e1", presences: ["absents", "pirate", "inscrits"] }).presences).toEqual(["inscrits", "absents"]);
    expect(lireAudience({ evenement: "e1" }).presences).toBeUndefined();
  });
});
