import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Reponse = { content: Record<string, unknown>[]; stop_reason: string };
const reponses: Reponse[] = [];
const requetes: { messages: unknown[] }[] = [];
const executees: string[] = [];
const lues: string[] = [];

vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {}
  class Anthropic {
    static APIError = APIError;
    static AuthenticationError = class extends APIError {};
    static RateLimitError = class extends APIError {};
    beta = {
      messages: {
        create: async (p: { messages: unknown[] }) => {
          requetes.push({ messages: structuredClone(p.messages) });
          const r = reponses.shift();
          if (!r) throw new APIError("plus de réponse");
          return r;
        },
      },
    };
  }
  return { default: Anthropic };
});
vi.mock("@/lib/session", () => ({ getCurrentUser: async () => ({ id: "u1", nom: "Rado Rakoto", visiteGM: null }) }));
const espace: { suspendue: boolean; restriction: "lecture" | "blocage" | null } = { suspendue: false, restriction: null };
vi.mock("@/lib/chambre-courante", () => ({ chambreCourante: async () => "c1", etatChambre: async () => espace }));
vi.mock("@/lib/profil-chambre", () => ({ getProfilChambre: async () => ({ nom: "Chambre test" }) }));
vi.mock("@/lib/fuseau-chambre", () => ({ getFuseau: async () => "Indian/Antananarivo" }));
vi.mock("@/lib/agent/outils", () => ({
  OUTILS: [],
  estAction: (n: string) => n === "creer_facture",
  executerLecture: async (n: string) => {
    lues.push(n);
    return [{ id: "m1", nom: "Atelier Rova" }];
  },
  resumerAction: async () => "Créer une facture pour Atelier Rova",
  executerAction: async (n: string) => {
    executees.push(n);
    return { ok: true, message: "Facture créée", lien: "/admin/paiements/f1" };
  },
}));

const { POST } = await import("@/app/api/agent/route");

const appel = (corps: object) =>
  POST(new Request("http://ucan.localhost:3000/api/agent", { method: "POST", body: JSON.stringify(corps) }) as never);
const question = [{ role: "user", content: [{ type: "text", text: "Facture de 50 $ pour Atelier Rova" }] }];
const outil = (name: string, id = `tu-${name}`) => ({ content: [{ type: "tool_use", id, name, input: {} }], stop_reason: "tool_use" });
const texte = (t: string) => ({ content: [{ type: "text", text: t }], stop_reason: "end_turn" });

beforeEach(() => {
  process.env.ANTHROPIC_API_KEY = "cle";
  reponses.length = requetes.length = executees.length = lues.length = 0;
  espace.suspendue = false;
  espace.restriction = null;
});
afterEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
});

describe("route de l’agent IA", () => {
  it("reste inactive sans clé", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const r = await appel({ messages: question });
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ erreur: "L’IA n’est pas encore branchée." });
  });

  it("enchaîne les lectures puis répond", async () => {
    reponses.push(outil("rechercher"), texte("Atelier Rova est à jour."));
    const r = await (await appel({ messages: question })).json();
    expect(lues).toEqual(["rechercher"]);
    expect(r.bulles).toEqual([{ type: "texte", texte: "Atelier Rova est à jour." }]);
    expect(r.messages.map((m: { role: string }) => m.role)).toEqual(["user", "assistant", "user", "assistant"]);
    expect(r.messages[2].content[0]).toMatchObject({ type: "tool_result", tool_use_id: "tu-rechercher" });
  });

  it("propose l’action sans l’exécuter", async () => {
    reponses.push(outil("creer_facture"));
    const r = await (await appel({ messages: question })).json();
    expect(executees).toEqual([]);
    expect(r.bulles).toEqual([{ type: "proposition", toolUseId: "tu-creer_facture", resume: "Créer une facture pour Atelier Rova" }]);
  });

  it("exécute l’action confirmée puis laisse l’IA conclure", async () => {
    reponses.push(outil("creer_facture"));
    const proposee = await (await appel({ messages: question })).json();
    reponses.push(texte("C’est fait."));
    const r = await (await appel({ messages: proposee.messages, confirmation: { toolUseId: "tu-creer_facture", approuve: true } })).json();
    expect(executees).toEqual(["creer_facture"]);
    expect(r.bulles).toEqual([{ type: "resultat", ok: true, message: "Facture créée", lien: "/admin/paiements/f1" }, { type: "texte", texte: "C’est fait." }]);
    expect(requetes.at(-1)!.messages.at(-1)).toMatchObject({ role: "user", content: [{ type: "tool_result", tool_use_id: "tu-creer_facture" }] });
  });

  it("n’exécute rien si l’équipe annule", async () => {
    reponses.push(outil("creer_facture"));
    const proposee = await (await appel({ messages: question })).json();
    reponses.push(texte("D’accord, je n’ai rien fait."));
    await appel({ messages: proposee.messages, confirmation: { toolUseId: "tu-creer_facture", approuve: false } });
    expect(executees).toEqual([]);
    expect(requetes.at(-1)!.messages.at(-1)).toMatchObject({ content: [{ type: "tool_result", content: "L’utilisateur a annulé cette action." }] });
  });

  it("transmet la correction à l’IA au lieu d’exécuter", async () => {
    reponses.push(outil("creer_facture"));
    const proposee = await (await appel({ messages: question })).json();
    reponses.push(outil("creer_facture", "tu-2"));
    const r = await (await appel({ messages: proposee.messages, confirmation: { toolUseId: "tu-creer_facture", approuve: false, correction: "Plutôt 80 $" } })).json();
    expect(executees).toEqual([]);
    expect(requetes.at(-1)!.messages.at(-1)).toMatchObject({ content: [{ type: "tool_result", content: "L’utilisateur n’a pas confirmé cette action. Il demande : « Plutôt 80 $ »" }] });
    expect(r.bulles).toEqual([{ type: "proposition", toolUseId: "tu-2", resume: "Créer une facture pour Atelier Rova" }]);
  });

  it("refuse une confirmation qui ne correspond à aucune action en attente", async () => {
    const r = await appel({ messages: question, confirmation: { toolUseId: "inconnu", approuve: true } });
    expect(r.status).toBe(409);
    expect(executees).toEqual([]);
  });

  it("garde l’action faite même si l’IA tombe ensuite", async () => {
    reponses.push(outil("creer_facture"));
    const proposee = await (await appel({ messages: question })).json();
    const r = await (await appel({ messages: proposee.messages, confirmation: { toolUseId: "tu-creer_facture", approuve: true } })).json();
    expect(r.erreur).toBe("L’IA est indisponible pour le moment. Réessayez plus tard.");
    expect(r.bulles[0]).toMatchObject({ type: "resultat", ok: true });
    expect(r.messages.at(-1).content[0]).toMatchObject({ type: "tool_result" });
  });

  it("en lecture seule, lit encore mais ne propose aucune action", async () => {
    espace.restriction = "lecture";
    reponses.push(outil("rechercher"), outil("creer_facture"), texte("L’espace est en lecture seule."));
    const r = await (await appel({ messages: question })).json();
    expect(lues).toEqual(["rechercher"]);
    expect(executees).toEqual([]);
    expect(r.bulles).toEqual([{ type: "texte", texte: "L’espace est en lecture seule." }]);
    expect(requetes.at(-1)!.messages.at(-1)).toMatchObject({ role: "user", content: [{ type: "tool_result", tool_use_id: "tu-creer_facture", is_error: true }] });
  });

  it("en lecture seule, n’exécute pas une action proposée avant", async () => {
    reponses.push(outil("creer_facture"));
    const proposee = await (await appel({ messages: question })).json();
    espace.restriction = "lecture";
    reponses.push(texte("Réglez d’abord la facture."));
    const r = await (await appel({ messages: proposee.messages, confirmation: { toolUseId: "tu-creer_facture", approuve: true } })).json();
    expect(executees).toEqual([]);
    expect(r.bulles[0]).toMatchObject({ type: "resultat", ok: false, lien: "/admin/abonnement?onglet=factures#onglets" });
    expect(r.bulles[0].message).toContain("lecture seule");
  });

  it("ne répond plus dans un espace bloqué ou suspendu", async () => {
    espace.restriction = "blocage";
    expect((await appel({ messages: question })).status).toBe(403);
    espace.restriction = null;
    espace.suspendue = true;
    expect((await appel({ messages: question })).status).toBe(403);
    expect(requetes).toEqual([]);
  });
});

describe("route de l’agent IA avec Gemini", () => {
  type Envoi = { contents: { role: string; parts: Record<string, unknown>[] }[] };
  const envois: Envoi[] = [];
  const gemini: { statut?: number; corps: object }[] = [];
  const appelG = (name: string) => ({ corps: { candidates: [{ content: { parts: [{ functionCall: { name, args: {} }, thoughtSignature: `sig-${name}` }] }, finishReason: "STOP" }] } });
  const texteG = (t: string) => ({ corps: { candidates: [{ content: { parts: [{ text: t }] }, finishReason: "STOP" }] } });

  beforeEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
    process.env.GEMINI_API_KEY = "cle-gemini";
    envois.length = gemini.length = 0;
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      envois.push(JSON.parse(init.body));
      const r = gemini.shift() ?? { statut: 429, corps: { error: { message: "Quota" } } };
      return Response.json(r.corps, { status: r.statut ?? 200 });
    });
  });
  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    vi.unstubAllGlobals();
  });

  it("répond avec Gemini quand seule sa clé est là", async () => {
    gemini.push(appelG("rechercher"), texteG("Atelier Rova est à jour."));
    const r = await (await appel({ messages: question })).json();
    expect(requetes).toEqual([]);
    expect(lues).toEqual(["rechercher"]);
    expect(r.bulles).toEqual([{ type: "texte", texte: "Atelier Rova est à jour." }]);
    expect(envois[1].contents.map((c) => c.role)).toEqual(["user", "model", "user"]);
    expect(envois[1].contents[1].parts[0]).toEqual({ functionCall: { name: "rechercher", args: {} }, thoughtSignature: "sig-rechercher" });
    expect(envois[1].contents[2].parts[0]).toMatchObject({ functionResponse: { name: "rechercher" } });
  });

  it("rend la signature de l’action à Gemini après la confirmation", async () => {
    gemini.push(appelG("creer_facture"));
    const proposee = await (await appel({ messages: question })).json();
    expect(proposee.bulles[0]).toMatchObject({ type: "proposition", resume: "Créer une facture pour Atelier Rova" });
    gemini.push(texteG("C’est fait."));
    const r = await (await appel({ messages: proposee.messages, confirmation: { toolUseId: proposee.bulles[0].toolUseId, approuve: true } })).json();
    expect(executees).toEqual(["creer_facture"]);
    expect(r.bulles.at(-1)).toEqual({ type: "texte", texte: "C’est fait." });
    expect(envois[1].contents[1].parts[0]).toMatchObject({ thoughtSignature: "sig-creer_facture" });
    expect(envois[1].contents[2].parts[0]).toMatchObject({ functionResponse: { name: "creer_facture" } });
  });

  it("dit quand la limite gratuite est atteinte", async () => {
    const r = await (await appel({ messages: question })).json();
    expect(r.erreur).toBe("L’IA est très sollicitée : réessayez dans une minute.");
  });

  it("nomme la clé Gemini quand elle est refusée", async () => {
    gemini.push({ statut: 400, corps: { error: { message: "API key not valid", details: [{ reason: "API_KEY_INVALID" }] } } });
    const r = await (await appel({ messages: question })).json();
    expect(r.erreur).toBe("La clé de l’IA est refusée : vérifiez GEMINI_API_KEY.");
  });
});
