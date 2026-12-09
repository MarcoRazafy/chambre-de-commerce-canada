import { execFileSync } from "node:child_process";

/** Avant les tests : base remise à zéro et comptes d'essai posés */
export default function preparer() {
  execFileSync("npx", ["tsx", "e2e/preparer-base.ts"], { stdio: "inherit" });
}
