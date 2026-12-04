import { DELAI_REGLEMENT_JOURS, RESTRICTION_PAR_DEFAUT, RESTRICTIONS, RETARD_BLOCAGE_JOURS } from "@/lib/membership";
import type { RestrictionMembre } from "@/lib/types";

export type Delais = { reglement: number; blocage: number; restriction: RestrictionMembre };
export const DELAIS_PAR_DEFAUT: Delais = { reglement: DELAI_REGLEMENT_JOURS, blocage: RETARD_BLOCAGE_JOURS, restriction: RESTRICTION_PAR_DEFAUT };
export const DELAI_MAX = 365;

export const delaiValide = (n: unknown, defaut: number) =>
  typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= DELAI_MAX ? n : defaut;

export const restrictionValide = (r: unknown): RestrictionMembre =>
  RESTRICTIONS.includes(r as RestrictionMembre) ? (r as RestrictionMembre) : RESTRICTION_PAR_DEFAUT;
