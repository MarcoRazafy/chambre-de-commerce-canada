import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { formulaireOuvert } from "@/lib/formulaire-ouvert";

const requete = (origine = "http://dev.localhost:3000") =>
  new NextRequest("http://dev.localhost:3000/auth/deconnexion", {
    method: "POST",
    headers: { host: "dev.localhost:3000", origin: origine, "content-type": "application/x-www-form-urlencoded" },
    body: "",
  });

describe("formulaire ouvert (déconnexion, changement de compte)", () => {
  it("même adresse : redirection 303", async () => {
    const r = await formulaireOuvert(requete(), async () => redirect("/auth"));
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("/auth");
  });

  it("autre adresse : une page qui repart aussitôt (la politique form-action 'self' bloquerait la redirection)", async () => {
    const r = await formulaireOuvert(requete(), async () => redirect("http://client.localhost:3000/auth?chambre=ucan&x=\"<"));
    expect(r.status).toBe(200);
    const html = await r.text();
    expect(html).toContain('<meta http-equiv="refresh" content="0;url=http://client.localhost:3000/auth?chambre=ucan&amp;x=&quot;&lt;">');
    expect(html).not.toContain('x="<');
  });

  it("formulaire venu d'ailleurs : refusé", async () => {
    const r = await formulaireOuvert(requete("https://pirate.example"), async () => redirect("/auth"));
    expect(r.status).toBe(403);
  });
});
