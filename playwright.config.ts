import { existsSync, readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { E2E_DATABASE_URL, PORT } from "./e2e/comptes";

/*
 * Tests de bout en bout : un second serveur Next (port 3100, dossier .next/e2e) sur la base Docker des tests.
 * Mode développement : c'est lui qui reconnaît dev.localhost, manager.localhost et les sous-domaines des Chambres en http.
 * Aucune clé du .env local n'atteint ce serveur (e-mails, Stripe, Google…) : chacune est vidée avant de poser celles des tests.
 */
const clesVidees = existsSync(".env")
  ? Object.fromEntries([...readFileSync(".env", "utf8").matchAll(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/gm)].map((m) => [m[1], ""]))
  : {};

const navigateur = process.env.CI ? {} : { channel: "chrome" };

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 240_000,
  expect: { timeout: 30_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "fr-FR",
    timezoneId: "Indian/Antananarivo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    navigationTimeout: 90_000,
  },
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], ...navigateur } }],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/connexion`,
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      ...clesVidees,
      NODE_ENV: "development",
      NEXT_DIST_DIR: ".next/e2e",
      NEXT_TELEMETRY_DISABLED: "1",
      DATABASE_URL: E2E_DATABASE_URL,
      AUTH_SECRET: "secret-des-tests-de-bout-en-bout",
      APP_URL: `http://localhost:${PORT}`,
      PORT: String(PORT),
      TZ: "Indian/Antananarivo",
      STOCKAGE_RACINE: ".next/e2e/stockage",
    },
  },
});
