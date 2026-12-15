import { describe, expect, it } from "vitest";
import { depuisGemini, versGemini } from "@/lib/agent/gemini";

const reponse = (parts: object[], finishReason = "STOP") => ({ candidates: [{ content: { parts }, finishReason }] });

describe("passage à Gemini", () => {
  it("ignore les pensées et ne garde que le premier appel d’outil", () => {
    const r = depuisGemini(
      reponse([
        { text: "je réfléchis", thought: true },
        { text: "Je cherche." },
        { functionCall: { id: "a1", name: "rechercher", args: { quoi: "membres", texte: "" } }, thoughtSignature: "sig" },
        { functionCall: { id: "a2", name: "tableau_de_bord", args: {} } },
      ]),
    );
    expect(r.stop_reason).toBe("tool_use");
    expect(r.content).toEqual([
      { type: "text", text: "Je cherche." },
      { type: "tool_use", id: "a1", name: "rechercher", input: { quoi: "membres", texte: "" }, signature: "sig" },
    ]);
  });

  it("donne un identifiant à l’appel qui n’en a pas", () => {
    const r = depuisGemini(reponse([{ functionCall: { name: "tableau_de_bord" } }]));
    expect(r.content[0]).toMatchObject({ type: "tool_use", name: "tableau_de_bord", input: {} });
    expect((r.content[0] as { id: string }).id).toMatch(/^appel_[\w-]+$/);
  });

  it("traite un blocage comme un refus", () => {
    expect(depuisGemini({ promptFeedback: { blockReason: "SAFETY" } }).stop_reason).toBe("refusal");
    expect(depuisGemini(reponse([], "PROHIBITED_CONTENT")).stop_reason).toBe("refusal");
  });

  it("ne laisse jamais une réponse vide", () => {
    expect(depuisGemini(reponse([], "MALFORMED_FUNCTION_CALL"))).toEqual({ content: [{ type: "text", text: "Je n’ai pas compris : reformulez la demande." }], stop_reason: "end_turn" });
  });

  it("retrouve le nom de l’outil pour chaque résultat et saute les tours vides", () => {
    const contenus = versGemini([
      { role: "user", content: "Bonjour" },
      { role: "assistant", content: [{ type: "tool_use", id: "a1", name: "details_membre", input: { id: "m1" } }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "a1", content: "Introuvable", is_error: true }] },
      { role: "assistant", content: [] },
    ]);
    expect(contenus).toEqual([
      { role: "user", parts: [{ text: "Bonjour" }] },
      { role: "model", parts: [{ functionCall: { name: "details_membre", args: { id: "m1" } } }] },
      { role: "user", parts: [{ functionResponse: { name: "details_membre", response: { erreur: "Introuvable" } } }] },
    ]);
  });
});
