import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  actionsFermees,
  isAccessLocked,
  isOverdueWarning,
  joursDeRetard,
  lockReason,
  retardBloque,
  retardLectureSeule,
  RETARD_BLOCAGE_JOURS,
  seuilRestriction,
} from "@/lib/membership";
import type { Member, MemberStatus, RestrictionMembre } from "@/lib/types";

const membre = (statut: MemberStatus, retardDepuis: string | null = null, restriction?: RestrictionMembre) =>
  ({ id: "m", nom: "Essai", statut, retardDepuis, restriction }) as Member;

beforeEach(() => vi.stubEnv("CANCHAM_TODAY", "2026-09-21"));
afterEach(() => vi.unstubAllEnvs());

describe("accès selon la cotisation", () => {
  it("ouvre tout à un membre à jour", () => {
    const m = membre("a_jour");
    expect(isAccessLocked(m)).toBe(false);
    expect(lockReason(m)).toBeNull();
    expect(isOverdueWarning(m)).toBe(false);
  });

  it("restreint une candidature et une adhésion en attente de paiement", () => {
    for (const statut of ["candidature", "en_attente"] as const) {
      expect(isAccessLocked(membre(statut))).toBe(true);
      expect(lockReason(membre(statut))).toBe("adhesion_en_attente");
    }
  });

  it("prévient sans couper pendant le délai de grâce", () => {
    const m = membre("en_retard", "2026-09-01");
    expect(joursDeRetard(m)).toBe(20);
    expect(isAccessLocked(m)).toBe(false);
    expect(isOverdueWarning(m)).toBe(true);
  });

  it("coupe au-delà du délai, pas le jour même", () => {
    const auSeuil = membre("en_retard", "2026-08-22");
    expect(joursDeRetard(auSeuil)).toBe(RETARD_BLOCAGE_JOURS);
    expect(isAccessLocked(auSeuil)).toBe(false);

    const auDela = membre("en_retard", "2026-08-21");
    expect(joursDeRetard(auDela)).toBe(RETARD_BLOCAGE_JOURS + 1);
    expect(isAccessLocked(auDela)).toBe(true);
    expect(lockReason(auDela)).toBe("retard_bloquant");
  });

  it("ne compte aucun retard sans date de bascule", () => {
    expect(joursDeRetard(membre("a_jour"))).toBe(0);
    expect(joursDeRetard(null)).toBe(0);
    expect(isAccessLocked(null)).toBe(false);
  });

  it("lecture seule au-delà du délai : les pages restent ouvertes, les actions se ferment", () => {
    const pendant = membre("en_retard", "2026-08-22", "lecture");
    expect(retardLectureSeule(pendant)).toBe(false);
    expect(actionsFermees(pendant)).toBe(false);
    expect(isOverdueWarning(pendant)).toBe(true);

    const apres = membre("en_retard", "2026-08-21", "lecture");
    expect(retardLectureSeule(apres)).toBe(true);
    expect(retardBloque(apres)).toBe(false);
    expect(isAccessLocked(apres)).toBe(false);
    expect(actionsFermees(apres)).toBe(true);
    expect(isOverdueWarning(apres)).toBe(false);
  });

  it("ne restreint jamais si la Chambre l'a choisi, même après des mois de retard", () => {
    const m = membre("en_retard", "2026-01-01", "aucune");
    expect(seuilRestriction(m)).toBeNull();
    expect(isAccessLocked(m)).toBe(false);
    expect(actionsFermees(m)).toBe(false);
    expect(isOverdueWarning(m)).toBe(true);
  });

  it("ne restreint jamais un membre en exception, quel que soit le choix de la Chambre", () => {
    for (const restriction of ["blocage", "lecture"] as const) {
      const m = { ...membre("en_retard", "2026-01-01", restriction), jamaisRestreint: true };
      expect(seuilRestriction(m)).toBeNull();
      expect(isAccessLocked(m)).toBe(false);
      expect(retardLectureSeule(m)).toBe(false);
      expect(actionsFermees(m)).toBe(false);
      expect(isOverdueWarning(m)).toBe(true);
    }
  });

  it("l'exception ne rouvre pas une adhésion en attente", () => {
    const m = { ...membre("en_attente"), jamaisRestreint: true };
    expect(isAccessLocked(m)).toBe(true);
    expect(actionsFermees(m)).toBe(true);
  });

  it("bloque par défaut quand la Chambre n'a rien choisi", () => {
    const m = membre("en_retard", "2026-08-21");
    expect(seuilRestriction(m)).toBe(RETARD_BLOCAGE_JOURS);
    expect(retardBloque(m)).toBe(true);
    expect(retardLectureSeule(m)).toBe(false);
    expect(actionsFermees(m)).toBe(true);
  });
});
