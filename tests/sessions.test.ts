import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const depose = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: (nom: string, valeur: string) => depose.set(nom, valeur),
    get: (nom: string) =>
      depose.has(nom) ? { value: depose.get(nom) } : undefined,
    delete: (nom: string) => depose.delete(nom),
  }),
}));

// Les comptes « equipe-… » sont des comptes d'équipe : chaque connexion leur donne un nouvel appareil
const { appareils, regle } = vi.hoisted(() => ({ appareils: new Map<string, string>(), regle: { active: true } }));
vi.mock("@/lib/appareil", () => ({
  unAppareilParCompte: () => regle.active,
  lierAppareil: async (userId: string) => {
    if (!userId.startsWith("equipe")) return null;
    const id = `app${appareils.size + 1}-${Math.random().toString(36).slice(2, 10)}`;
    appareils.set(userId, id);
    return id;
  },
}));

const {
  hacher,
  lireSession,
  NOM_COOKIE,
  ouvrirSession,
  sessionPerimee,
  sessionRemplacee,
  signer,
  verifier,
} = await import("@/lib/auth");

const compte = (userId: string) => ({ role: "admin", sessionActive: appareils.get(userId) ?? null });

async function jetonPour(userId: string): Promise<string> {
  await ouvrirSession(userId);
  return depose.get(NOM_COOKIE)!;
}

beforeEach(() => depose.clear());
afterEach(() => vi.useRealTimers());

describe("mots de passe", () => {
  it("vérifie le bon et refuse les autres", () => {
    const empreinte = hacher("correct-cheval-pile");
    expect(empreinte).not.toContain("correct-cheval-pile");
    expect(verifier("correct-cheval-pile", empreinte)).toBe(true);
    expect(verifier("Correct-cheval-pile", empreinte)).toBe(false);
    expect(verifier("", empreinte)).toBe(false);
  });

  it("sale chaque empreinte : deux fois le même mot de passe, deux empreintes", () => {
    expect(hacher("identique")).not.toBe(hacher("identique"));
  });

  it("refuse un compte sans mot de passe ou une empreinte abîmée", () => {
    expect(verifier("nimporte", null)).toBe(false);
    expect(verifier("nimporte", "md5$abc$def")).toBe(false);
  });
});

describe("cookie de session", () => {
  it("se relit", async () => {
    const session = lireSession(await jetonPour("u1"));
    expect(session?.userId).toBe("u1");
  });

  it("refuse un identifiant modifié", async () => {
    const jeton = await jetonPour("u1");
    expect(lireSession(jeton.replace(/^u1\./, "admin."))).toBeNull();
  });

  it("refuse une signature fabriquée ou absente", async () => {
    const jeton = await jetonPour("u1");
    const charge = jeton.slice(0, jeton.lastIndexOf("."));
    expect(lireSession(`${charge}.fausse`)).toBeNull();
    expect(lireSession(charge)).toBeNull();
    expect(lireSession(undefined)).toBeNull();
    expect(lireSession("")).toBeNull();
  });

  it("expire au bout de trente jours", async () => {
    vi.useFakeTimers();
    const jeton = await jetonPour("u1");
    vi.advanceTimersByTime(29 * 86_400_000);
    expect(lireSession(jeton)).not.toBeNull();
    vi.advanceTimersByTime(2 * 86_400_000);
    expect(lireSession(jeton)).toBeNull();
  });

  it("ne survit pas à un changement de mot de passe", async () => {
    vi.useFakeTimers();
    const session = lireSession(await jetonPour("u1"))!;
    expect(sessionPerimee(session, null)).toBe(false);
    const plusTard = new Date(Date.now() + 3_600_000);
    expect(sessionPerimee(session, plusTard)).toBe(true);
    vi.setSystemTime(plusTard);
    const nouvelle = lireSession(await jetonPour("u1"))!;
    expect(sessionPerimee(nouvelle, plusTard)).toBe(false);
  });
});

describe("un compte d'équipe, un appareil", () => {
  it("une connexion sur un autre appareil ferme la précédente", async () => {
    const premiere = lireSession(await jetonPour("equipe-1"))!;
    expect(sessionRemplacee(premiere, compte("equipe-1"))).toBe(false);
    const seconde = lireSession(await jetonPour("equipe-1"))!;
    expect(sessionRemplacee(premiere, compte("equipe-1"))).toBe(true);
    expect(sessionRemplacee(seconde, compte("equipe-1"))).toBe(false);
  });

  it("ne touche pas aux membres", async () => {
    const session = lireSession(await jetonPour("membre-1"))!;
    expect(session.appareil).toBeNull();
    expect(sessionRemplacee(session, { role: "membre", sessionActive: "autre" })).toBe(false);
  });

  it("une visite de la plateforme ne ferme pas la connexion de l'équipe", async () => {
    const equipe = lireSession(await jetonPour("equipe-2"))!;
    await ouvrirSession("equipe-2", false, true);
    const visite = lireSession(depose.get(NOM_COOKIE))!;
    expect(visite.visite).toBe(true);
    expect(visite.appareil).toBeNull();
    expect(sessionRemplacee(visite, compte("equipe-2"))).toBe(false);
    expect(sessionRemplacee(equipe, compte("equipe-2"))).toBe(false);
  });

  it("un cookie d'avant la règle tient jusqu'à la prochaine connexion du compte", () => {
    const charge = `equipe-3.${Date.now() + 3_600_000}`;
    const ancien = lireSession(`${charge}.${signer(charge)}`)!;
    expect(ancien.appareil).toBeNull();
    expect(sessionRemplacee(ancien, { role: "admin", sessionActive: null })).toBe(false);
    expect(sessionRemplacee(ancien, { role: "admin", sessionActive: "nouvel-appareil" })).toBe(true);
  });

  it("refuse un appareil réécrit dans le cookie", async () => {
    const jeton = await jetonPour("equipe-4");
    const id = appareils.get("equipe-4")!;
    expect(lireSession(jeton.replace(`.${id}.`, ".autre."))).toBeNull();
  });
});

describe("règle coupée : un compte d'équipe ouvert sur plusieurs appareils", () => {
  beforeEach(() => {
    regle.active = false;
  });
  afterEach(() => {
    regle.active = true;
  });

  it("deux connexions du même compte restent ouvertes, sans lier d'appareil", async () => {
    const avant = appareils.size;
    const premiere = lireSession(await jetonPour("equipe-5"))!;
    const seconde = lireSession(await jetonPour("equipe-5"))!;
    expect(appareils.size).toBe(avant);
    expect(premiere.appareil).toBeNull();
    expect(sessionRemplacee(premiere, compte("equipe-5"))).toBe(false);
    expect(sessionRemplacee(seconde, compte("equipe-5"))).toBe(false);
  });

  it("une connexion liée à un appareil avant la coupure reste ouverte", () => {
    const charge = `equipe-6.${Date.now() + 3_600_000}`;
    const ancienne = lireSession(`${charge}.${signer(charge)}`)!;
    expect(sessionRemplacee(ancienne, { role: "admin", sessionActive: "dernier-appareil" })).toBe(false);
  });
});

describe("mot de passe provisoire", () => {
  it("donne trois groupes de quatre signes, sans caractère ambigu", async () => {
    const { motDePasseProvisoire } = await import("@/lib/mots-de-passe");
    for (let i = 0; i < 50; i++) {
      const m = motDePasseProvisoire();
      expect(m).toMatch(
        /^[A-HJ-NP-Za-km-z2-9]{4}(-[A-HJ-NP-Za-km-z2-9]{4}){2}$/,
      );
      expect(m).not.toMatch(/[O0Il1]/);
    }
  });

  it("ne se répète pas", async () => {
    const { motDePasseProvisoire } = await import("@/lib/mots-de-passe");
    const tirages = new Set(Array.from({ length: 200 }, motDePasseProvisoire));
    expect(tirages.size).toBe(200);
  });

  it("passe la longueur minimale et se vérifie une fois haché", async () => {
    const { motDePasseProvisoire, hacher, verifier, MOT_DE_PASSE_MIN } =
      await import("@/lib/mots-de-passe");
    const m = motDePasseProvisoire();
    expect(m.length).toBeGreaterThanOrEqual(MOT_DE_PASSE_MIN);
    expect(verifier(m, hacher(m))).toBe(true);
  });
});
