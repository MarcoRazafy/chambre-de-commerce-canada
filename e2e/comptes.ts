/** Adresses, comptes et base des tests de bout en bout : jamais ceux du développement ni de la production */
export const PORT = 3100;

export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? "postgresql://e2e:e2e@127.0.0.1:55439/alliee_e2e";

export const MOT_DE_PASSE = "Essai-e2e-2026";

export const COMPTES = {
  gm: "gm@e2e.test",
  equipe: "equipe@e2e.test",
  membre: "membre@e2e.test",
  equipeAutre: "equipe-autre@e2e.test",
} as const;

export const ENTREPRISE_MEMBRE = "Entreprise Essai";
export const ENTREPRISE_AUTRE = "Entreprise Autre";
export const CHAMBRE_AUTRE = "Chambre Autre";
export const FACTURE_AUTRE = "P-2026-0001";

/** http://localhost:3100, http://dev.localhost:3100… */
export const adresse = (sous?: string) => `http://${sous ? `${sous}.` : ""}localhost:${PORT}`;
