import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const user = { id: "u1", visiteGM: null as string | null };
vi.mock("@/lib/session", () => ({ getCurrentUser: async () => user }));
const demandes: { where: Record<string, unknown> }[] = [];
const etat = { messages: [{ role: "user", content: "x" }], fil: [{ type: "moi", texte: "Prochains événements" }] };
vi.mock("@/lib/db", () => ({
  prisma: {
    conversationAgent: {
      findMany: async (a: { where: Record<string, unknown> }) => {
        demandes.push(a);
        return [{ id: "c1", titre: "Prochains événements", majLe: new Date("2026-12-17T10:00:00Z") }];
      },
      findFirst: async (a: { where: Record<string, unknown> }) => {
        demandes.push(a);
        return a.where.id === "c1" ? { etat } : null;
      },
    },
  },
}));

const { GET } = await import("@/app/api/agent/conversations/route");
const lire = async (suite = "") => {
  const { NextRequest } = await import("next/server");
  return (await GET(new NextRequest(`http://ucan.localhost:3000/api/agent/conversations${suite}`))).json();
};

beforeEach(() => {
  demandes.length = 0;
  user.visiteGM = null;
});

describe("historique de l’assistant, en lecture", () => {
  it("rend les conversations de la personne connectée seulement", async () => {
    expect(await lire()).toEqual({ conversations: [{ id: "c1", titre: "Prochains événements", majLe: "2026-12-17T10:00:00.000Z" }] });
    expect(demandes[0].where).toEqual({ userId: "u1" });
  });

  it("ouvre une conversation à soi, rien pour une autre", async () => {
    expect(await lire("?id=c1")).toEqual({ conversation: etat });
    expect(demandes[0].where).toEqual({ id: "c1", userId: "u1" });
    expect(await lire("?id=autre")).toEqual({ conversation: null });
  });

  it("ne montre rien pendant une visite de l’administrateur de la plateforme", async () => {
    user.visiteGM = "GM";
    expect(await lire()).toEqual({ conversations: [] });
    expect(await lire("?id=c1")).toEqual({ conversation: null });
    expect(demandes).toEqual([]);
  });
});
