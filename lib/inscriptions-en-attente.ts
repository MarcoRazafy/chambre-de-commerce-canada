import { codeInscription } from "@/lib/codes-accueil";
import type { Participant } from "@/lib/queries-admin";

// Inscription pas encore réglée, vue par l'équipe : une entrée par inscription (tous ses
// participants), pour voir ce qui reste à encaisser et relancer la personne.
export interface InscriptionEnAttente {
  cle: string;
  /** Code de l'inscription, pour le lien de paiement ; absent sans billet */
  code: string | null;
  personnes: Participant[];
  entreprise: string;
  email: string;
  telephone: string | null;
  /** Billets choisis, sans doublon */
  billets: string[];
  montant: number;
  /** Date ISO de l'inscription */
  depuis: string;
  origine: Participant["origine"];
}

const rang = (code: string | null) => Number(/-(\d{1,2})$/.exec(code ?? "")?.[1] ?? 1);

export function regrouperEnAttente(participants: Participant[]): InscriptionEnAttente[] {
  const groupes = new Map<string, InscriptionEnAttente>();
  const attente = participants
    .filter((p) => p.statut === "a_valider")
    .sort((a, b) => rang(a.code) - rang(b.code));
  for (const p of attente) {
    const code = p.code ? codeInscription(p.code) : null;
    const cle = code ?? p.id;
    const g = groupes.get(cle);
    if (g) {
      g.personnes.push(p);
      g.montant += p.montant;
      if (p.billetNom && !g.billets.includes(p.billetNom)) g.billets.push(p.billetNom);
      if (p.creeLe < g.depuis) g.depuis = p.creeLe;
      continue;
    }
    groupes.set(cle, {
      cle,
      code,
      personnes: [p],
      entreprise: p.entreprise,
      email: p.email,
      telephone: p.telephone,
      billets: p.billetNom ? [p.billetNom] : [],
      montant: p.montant,
      depuis: p.creeLe,
      origine: p.origine,
    });
  }
  // Les plus récentes d'abord : ce sont celles qu'on relance en premier
  return [...groupes.values()].sort((a, b) => b.depuis.localeCompare(a.depuis));
}
