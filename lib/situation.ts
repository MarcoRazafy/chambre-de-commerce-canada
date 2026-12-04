import { fmtDate } from "@/lib/format";
import {
  blocageDe,
  fmtCotisation,
  joursDeRetard,
  libelleFormule,
  restrictionDe,
  retardBloque,
  retardLectureSeule,
  seuilRestriction,
} from "@/lib/membership";
import type { Member } from "@/lib/types";

export interface Situation {
  detail: string;
  action: string | null;
  urgent: boolean;
}

export function situation(m: Member): Situation {
  switch (m.statut) {
    case "candidature":
      return {
        detail: `Demande déposée le ${fmtDate(m.adhesion, { day: "numeric", month: "long" })} · ${libelleFormule(m.formule)}`,
        action: "Examiner",
        urgent: false,
      };
    case "refusee":
      return {
        detail: `Demande refusée · déposée le ${fmtDate(m.adhesion, { day: "numeric", month: "long" })}`,
        action: null,
        urgent: false,
      };
    case "en_attente":
      return {
        detail: m.formule
          ? `Approuvée · cotisation attendue : ${fmtCotisation(m.formule)}`
          : "Approuvée · formule à choisir avant toute cotisation",
        action: "Encaisser",
        urgent: false,
      };
    case "en_retard": {
      const jours = joursDeRetard(m);
      const bloque = retardBloque(m);
      const lecture = retardLectureSeule(m);
      const retard = `${jours} jour${jours > 1 ? "s" : ""} de retard`;
      return {
        detail: bloque
          ? `${jours} jours de retard · accès bloqué`
          : lecture
            ? `${retard} · lecture seule`
            : seuilRestriction(m) === null
              ? retard
              : `${retard} · ${restrictionDe(m) === "lecture" ? "lecture seule" : "blocage"} dans ${blocageDe(m) - jours + 1} j`,
        action: "Relancer",
        urgent: bloque || lecture,
      };
    }
    default:
      return {
        detail: `Membre depuis ${fmtDate(m.adhesion, { month: "long", year: "numeric" })}`,
        action: null,
        urgent: false,
      };
  }
}
