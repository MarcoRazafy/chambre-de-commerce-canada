import { expect, test, type Page } from "@playwright/test";
import { seConnecter } from "./aide";
import { adresse, COMPTES, ENTREPRISE_MEMBRE } from "./comptes";

/*
 * Chaque page principale des espaces s'ouvre sans planter : ni erreur serveur, ni page « Incident », ni exception dans le navigateur.
 * Une session par espace, ouverte une fois ; chaque page est un test, pour voir d'un coup d'œil celle qui casse.
 */
const EQUIPE = [
  "", "abonnement", "actualites", "agenda", "contacts", "cotisations", "entreprise", "entreprise?onglet=identite", "entreprise?onglet=reseaux", "equipe", "etiquettes", "evenements", "journal",
  "maillage", "membres", "messagerie", "newsletter", "offres", "paiements", "parametres", "passerelles", "profil", "rappels",
  "recherche", "reglements", "rendez-vous", "ressources", "ressources/nouvelle",
];
const MEMBRE = [
  "", "actualites", "agenda", "aide", "annuaire", "contact", "cotisations", "evenements", "maillage", "messagerie",
  "profil", "recherche", "rendez-vous", "ressources",
];

async function ouvrir(page: Page, url: string) {
  const exceptions: string[] = [];
  const surException = (e: Error) => exceptions.push(e.message);
  page.on("pageerror", surException);
  try {
    const reponse = await page.goto(url);
    expect(reponse?.status() ?? 0, url).toBeLessThan(500);
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Cette page n’a pas pu s’afficher")).toHaveCount(0);
    expect(exceptions, `exceptions sur ${url}`).toEqual([]);
  } finally {
    page.off("pageerror", surException);
  }
}

for (const [espace, depart, compte, chemins, racine] of [
  ["équipe", `${adresse("dev")}/auth`, COMPTES.equipe, EQUIPE, `${adresse("dev")}/admin`],
  ["membre", `${adresse("principale")}/auth`, COMPTES.membre, MEMBRE, `${adresse("principale")}/membre`],
] as const) {
  test.describe(`Pages de l'espace ${espace}`, () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      test.setTimeout(240_000);
      page = await browser.newPage();
      await seConnecter(page, depart, compte);
      await expect(page).toHaveURL(new RegExp(racine.replace(/[.]/g, "\\.")), { timeout: 120_000 });
    });

    test.afterAll(async () => {
      await page?.close();
    });

    for (const chemin of chemins) {
      test(`${racine.replace(/^https?:\/\/[^/]+/, "")}/${chemin}`, async () => {
        await ouvrir(page, `${racine}/${chemin}`);
      });
    }

    test("fiche d'entreprise et sa fenêtre de modification", async () => {
      if (espace === "équipe") {
        await ouvrir(page, `${racine}/membres`);
        const lien = page.locator('a[href^="/admin/membres/"]').filter({ hasText: ENTREPRISE_MEMBRE }).first();
        await ouvrir(page, new URL((await lien.getAttribute("href")) ?? "", racine).href);
      } else {
        await ouvrir(page, `${racine}/profil`);
      }
      await page.getByRole("button", { name: /Modifier (la|ma) fiche/ }).first().click();
      await expect(page.locator("dialog[open]")).toBeVisible();
    });
  });
}
