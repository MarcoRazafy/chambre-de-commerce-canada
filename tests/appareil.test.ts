import { beforeEach, describe, expect, it, vi } from "vitest";

type Compte = { id: string; role: string; sessionActive: string | null };
type Abonnement = { endpoint: string; userId: string };

const { base } = vi.hoisted(() => ({
  base: { comptes: [] as Compte[], abonnements: [] as Abonnement[] },
}));

vi.mock("@/lib/db", () => {
  const user = {
    updateMany: async ({ where, data }: { where: { id: string; role: string }; data: { sessionActive: string } }) => {
      const touches = base.comptes.filter((c) => c.id === where.id && c.role === where.role);
      for (const c of touches) c.sessionActive = data.sessionActive;
      return { count: touches.length };
    },
  };
  const abonnementPush = {
    deleteMany: async ({ where }: { where: { userId: string; user: { role: string } } }) => {
      const role = base.comptes.find((c) => c.id === where.userId)?.role;
      const avant = base.abonnements.length;
      if (role === where.user.role) base.abonnements = base.abonnements.filter((a) => a.userId !== where.userId);
      return { count: avant - base.abonnements.length };
    },
  };
  return {
    prismaSysteme: {
      user,
      abonnementPush,
      $transaction: (operations: Promise<unknown>[]) => Promise.all(operations),
    },
  };
});

const { lierAppareil } = await import("@/lib/appareil");

beforeEach(() => {
  base.comptes = [
    { id: "chef", role: "admin", sessionActive: null },
    { id: "adherent", role: "membre", sessionActive: null },
  ];
  base.abonnements = [
    { endpoint: "https://push.exemple/ancien-telephone", userId: "chef" },
    { endpoint: "https://push.exemple/ancien-ordinateur", userId: "chef" },
    { endpoint: "https://push.exemple/telephone-membre", userId: "adherent" },
  ];
});

describe("un compte d'équipe, un appareil : notifications", () => {
  it("la connexion d'un compte d'équipe coupe les notifications des autres appareils", async () => {
    const appareil = await lierAppareil("chef");
    expect(appareil).toMatch(/^[\w-]{16}$/);
    expect(base.comptes[0].sessionActive).toBe(appareil);
    expect(base.abonnements.map((a) => a.userId)).toEqual(["adherent"]);
  });

  it("chaque connexion donne un nouvel appareil", async () => {
    const premier = await lierAppareil("chef");
    const second = await lierAppareil("chef");
    expect(second).not.toBe(premier);
    expect(base.comptes[0].sessionActive).toBe(second);
  });

  it("ne touche ni à la session ni aux notifications d'un membre", async () => {
    expect(await lierAppareil("adherent")).toBeNull();
    expect(base.comptes[1].sessionActive).toBeNull();
    expect(base.abonnements).toHaveLength(3);
  });
});
