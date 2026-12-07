import type { NextRequest } from "next/server";
import { deconnexion } from "@/lib/actions/auth";
import { formulaireOuvert } from "@/lib/formulaire-ouvert";

/** Se déconnecter, même quand l’espace est en lecture seule */
export const POST = (requete: NextRequest) => formulaireOuvert(requete, () => deconnexion());
