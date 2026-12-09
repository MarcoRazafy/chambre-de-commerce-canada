import { expect, test } from "@playwright/test";
import { adresse, MOT_DE_PASSE } from "./comptes";

test.describe("Inscriptions", () => {
  test("une entreprise demande son adhésion, qui attend l'examen de l'équipe", async ({ page }) => {
    const email = `candidat-${Date.now()}@e2e.test`;
    await page.goto(`${adresse("principale")}/auth/inscription`);
    await page.locator('input[name="nomRep"]').fill("Candidat");
    await page.locator('input[name="prenomRep"]').fill("Essai");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="tel"]').fill("34 12 345 67");
    await page.locator('input[name="ville"]').fill("Ville Essai");
    await page.locator('input[name="nom"]').fill("Société Candidate");
    await page.locator('label:has(input[type="radio"])').first().click();
    await page.locator('textarea[name="motivation"]').fill("Rejoindre le réseau des entreprises de la région.");
    await page.locator('form button[type="submit"]').click();

    await expect(page.getByText("Votre demande d’adhésion est envoyée.")).toBeVisible({ timeout: 120_000 });

    // Tant que l'équipe n'a pas validé la demande, la connexion l'explique
    await page.goto(`${adresse("principale")}/auth`);
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="motDePasse"]').fill(MOT_DE_PASSE);
    await page.getByRole("button", { name: /se connecter/i }).click();
    await expect(page.getByText(/demande d’adhésion est en cours d’examen/)).toBeVisible();
  });

  test("un visiteur crée sa Chambre et arrive dans son espace d'équipe", async ({ page }) => {
    const email = `createur-${Date.now()}@e2e.test`;
    await page.goto(`${adresse()}/creer-une-chambre`);
    await page.locator('input[name="nom"]').fill("Créateur");
    await page.locator('input[name="prenom"]').fill("Essai");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="tel"]').fill("34 12 345 67");
    await page.locator('input[name="ville"]').fill("Ville Essai");
    await page.locator('input[name="nomChambre"]').fill(`Chambre Créée ${Date.now()}`);
    await page.locator('label:has(input[type="radio"])').first().click();
    await page.locator('input[name="motDePasse"]').fill(MOT_DE_PASSE);
    await page.getByRole("button", { name: "Créer mon espace" }).click();

    await expect(page).toHaveURL(new RegExp(`^http://dev\\.localhost:\\d+/(demarrage|admin)`), { timeout: 120_000 });
  });
});
