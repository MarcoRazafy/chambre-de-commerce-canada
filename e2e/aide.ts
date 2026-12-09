import type { Page } from "@playwright/test";
import { MOT_DE_PASSE } from "./comptes";

/** Remplit un formulaire de connexion (équipe, membre ou GM) et l'envoie */
export async function seConnecter(page: Page, url: string, email: string, motDePasse = MOT_DE_PASSE) {
  await page.goto(url);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="motDePasse"]').fill(motDePasse);
  await page.getByRole("button", { name: /se connecter/i }).click();
}
