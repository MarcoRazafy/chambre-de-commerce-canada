import { expect, test } from "@playwright/test";
import { seConnecter } from "./aide";
import { adresse, CHAMBRE_AUTRE, COMPTES, FACTURE_AUTRE } from "./comptes";

test.describe("Espace administrateur de la plateforme", () => {
  test("sans session, l'espace du GM renvoie à sa connexion", async ({ page }) => {
    await page.goto(`${adresse("manager")}/gm/chambres`);
    await expect(page).toHaveURL(/\/gm\/connexion/);
  });

  test("le GM se connecte et arrive sur son tableau de bord", async ({ page }) => {
    await seConnecter(page, `${adresse("manager")}/gm/connexion`, COMPTES.gm);
    await expect(page).toHaveURL(new RegExp(`^${adresse("manager").replace(/\./g, "\\.")}/gm/?$`), { timeout: 120_000 });
    await expect(page.getByText("Revenu mensuel récurrent")).toBeVisible();
  });

  test("le GM confirme le paiement de la facture d'abonnement d'une Chambre", async ({ page }) => {
    await seConnecter(page, `${adresse("manager")}/gm/connexion`, COMPTES.gm);
    await expect(page).toHaveURL(/\/gm\/?$/);

    await page.goto(`${adresse("manager")}/gm/chambres`);
    const ligne = page.getByRole("row").filter({ hasText: CHAMBRE_AUTRE });
    await ligne.getByRole("button", { name: "Confirmer le paiement" }).click();

    const fenetre = page.getByRole("dialog");
    await expect(fenetre).toContainText(FACTURE_AUTRE);
    await fenetre.locator('select[name="mode"]').selectOption("Virement bancaire");
    await fenetre.getByRole("button", { name: "Confirmer le paiement" }).click();

    await expect(page.getByText(`Paiement confirmé · facture ${FACTURE_AUTRE} réglée`)).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: CHAMBRE_AUTRE }).getByRole("button", { name: "Confirmer le paiement" })).toHaveCount(0);
  });
});
