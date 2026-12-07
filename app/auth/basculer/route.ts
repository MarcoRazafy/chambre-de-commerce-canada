import type { NextRequest } from "next/server";
import { basculerCompte } from "@/lib/actions/auth";
import { formulaireOuvert } from "@/lib/formulaire-ouvert";

/** Passer à un autre compte lié (une autre Chambre), même quand l’espace est en lecture seule */
export const POST = (requete: NextRequest) => formulaireOuvert(requete, basculerCompte, "/membre");
