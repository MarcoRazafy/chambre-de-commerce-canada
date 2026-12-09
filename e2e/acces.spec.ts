import { expect, test } from "@playwright/test";
import { seConnecter } from "./aide";
import { adresse, COMPTES, ENTREPRISE_AUTRE, ENTREPRISE_MEMBRE } from "./comptes";

/** Premier passage sur une page : le serveur de développement la compile */
const PREMIERE_COMPILATION = 120_000;

const debut = (url: string) => new RegExp(`^${url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);

test.describe("Connexion et accès aux espaces", () => {
  test("l'équipe se connecte sur l'adresse partagée et ne voit que ses membres", async ({ page }) => {
    await seConnecter(page, `${adresse("dev")}/auth`, COMPTES.equipe);
    await expect(page).toHaveURL(debut(`${adresse("dev")}/admin`), { timeout: PREMIERE_COMPILATION });

    await page.goto(`${adresse("dev")}/admin/membres`);
    await expect(page.getByText(ENTREPRISE_MEMBRE).first()).toBeVisible();
    await expect(page.getByText(ENTREPRISE_AUTRE)).toHaveCount(0);
  });

  test("un mauvais mot de passe est refusé", async ({ page }) => {
    await seConnecter(page, `${adresse("dev")}/auth`, COMPTES.equipe, "pas-le-bon-mot-de-passe");
    await expect(page.getByText("Adresse ou mot de passe incorrect.")).toBeVisible();
    await expect(page).toHaveURL(debut(`${adresse("dev")}/auth`));
  });

  test("un membre entre dans son espace, pas dans celui de l'équipe", async ({ page }) => {
    await seConnecter(page, `${adresse("principale")}/auth`, COMPTES.membre);
    await expect(page).toHaveURL(debut(`${adresse("principale")}/membre`), { timeout: PREMIERE_COMPILATION });

    await page.goto(`${adresse("principale")}/admin`);
    await expect(page).not.toHaveURL(/\/admin/);
  });

  test("l'équipe d'une autre Chambre ne voit que les siens", async ({ page }) => {
    await seConnecter(page, `${adresse("dev")}/auth`, COMPTES.equipeAutre);
    await expect(page).toHaveURL(debut(`${adresse("dev")}/admin`), { timeout: PREMIERE_COMPILATION });

    await page.goto(`${adresse("dev")}/admin/membres`);
    await expect(page.getByText(ENTREPRISE_AUTRE).first()).toBeVisible();
    await expect(page.getByText(ENTREPRISE_MEMBRE)).toHaveCount(0);
  });

  test("le compte d'une autre Chambre n'ouvre pas de session chez celle-ci", async ({ page }) => {
    await seConnecter(page, `${adresse("principale")}/auth`, COMPTES.equipeAutre);
    await expect(page).toHaveURL(debut(`${adresse("dev")}/auth`));

    await page.goto(`${adresse("principale")}/admin`);
    await expect(page).toHaveURL(/\/auth/);
  });
});
