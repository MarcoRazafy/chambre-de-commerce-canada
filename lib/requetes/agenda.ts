import "server-only";
import { getDelais } from "@/lib/delais-chambre";
import { ADHESION_PENDING, fmtMontant } from "@/lib/membership";
import { ajouterJours, dateRestriction, renouvellementCotisation, echeanceFacture, trierElements, type ElementAgenda } from "@/lib/agenda";
import { prisma } from "@/lib/db";
import { nomFacture } from "@/lib/factures";
import { aujourdhuiISO, jourBase } from "@/lib/format";
import { EVENT_FORMAT_LABEL, toISODate } from "@/lib/enums";
import { getDernierReglementCotisation } from "@/lib/requetes/paiements";

export async function getAgenda(
  { userId, memberId }: { userId: string; memberId: string | null },
  du: string,
  au: string,
): Promise<ElementAgenda[]> {
  const delais = await getDelais();
  const aujourdhui = aujourdhuiISO();
  const periode = { gte: jourBase(du), lte: jourBase(au) };

  const [evenements, factures, membre, dernierReglement, rappels, rendezvous] =
    await Promise.all([
      prisma.event.findMany({
        where: { date: periode },
        select: {
          id: true,
          titre: true,
          date: true,
          debut: true,
          fin: true,
          lieu: true,
          format: true,
          inscriptions: memberId
            ? { where: { memberId }, select: { id: true } }
            : false,
        },
      }),
      memberId
        ? prisma.invoice.findMany({
            where: {
              memberId,
              statut: "envoyee",
              date: {
                gte: jourBase(ajouterJours(du, -delais.reglement)),
                lte: jourBase(ajouterJours(au, -delais.reglement)),
              },
            },
            select: {
              id: true,
              numero: true,
              date: true,
              objet: true,
              montant: true,
              devise: true,
            },
          })
        : [],
      memberId
        ? prisma.member.findUnique({
            where: { id: memberId },
            select: { statut: true, adhesion: true, retardDepuis: true, jamaisRestreint: true },
          })
        : null,
      memberId ? getDernierReglementCotisation(memberId) : null,
      rappelsAgenda(userId, du, au),
      prisma.rendezvous.findMany({
        where: { userId, annuleLe: null, jour: periode },
        select: {
          id: true,
          jour: true,
          debut: true,
          fin: true,
          motif: true,
          type: { select: { titre: true } },
        },
      }),
    ]);

  const elements: ElementAgenda[] = [];

  for (const e of evenements) {
    const inscrit = Array.isArray(e.inscriptions) && e.inscriptions.length > 0;
    elements.push({
      id: `evenement-${e.id}`,
      type: inscrit ? "inscription" : "evenement",
      titre: e.titre,
      jour: toISODate(e.date),
      debut: e.debut,
      fin: e.fin,
      lieu: e.lieu,
      detail: EVENT_FORMAT_LABEL[e.format],
      href: `/membre/evenements/${e.id}`,
    });
  }

  for (const r of rendezvous) {
    elements.push({
      id: `rendezvous-${r.id}`,
      type: "rendezvous",
      titre: r.type.titre,
      jour: toISODate(r.jour),
      debut: r.debut,
      fin: r.fin,
      detail: r.motif ?? "Avec l’équipe de la Chambre",
      href: "/membre/rendez-vous",
    });
  }

  for (const f of factures) {
    const jour = echeanceFacture(toISODate(f.date), delais.reglement);
    elements.push({
      id: `facture-${f.id}`,
      type: "echeance",
      titre: `Facture ${f.numero} à régler`,
      jour,
      debut: null,
      fin: null,
      detail: `${f.objet} · ${fmtMontant(f.montant, f.devise)}`,
      href: `/membre/cotisations/${f.id}`,
      urgent: jour < aujourdhui,
    });
  }

  if (membre && !ADHESION_PENDING.includes(membre.statut)) {
    const jour = renouvellementCotisation({
      factures: [],
      adhesion: dernierReglement ?? toISODate(membre.adhesion),
      aJour: true,
    });
    const reglee =
      jour !== null && jour < aujourdhui && membre.statut === "a_jour";
    if (jour && jour >= du && jour <= au) {
      elements.push({
        id: "cotisation",
        type: "echeance",
        titre: "Renouvellement de la cotisation",
        jour,
        debut: null,
        fin: null,
        detail: reglee ? "Réglée" : "Cotisation annuelle",
        href: "/membre/cotisations",
        fait: reglee,
        urgent: !reglee && jour < aujourdhui,
      });
    }
  }

  if (membre?.statut === "en_retard" && membre.retardDepuis && !membre.jamaisRestreint && delais.restriction !== "aucune") {
    const jour = dateRestriction(toISODate(membre.retardDepuis), delais.blocage);
    if (jour >= du && jour <= au) {
      elements.push({
        id: "restriction",
        type: "echeance",
        titre: delais.restriction === "lecture"
          ? "Espace en lecture seule si la cotisation n’est pas réglée"
          : "Accès restreint si la cotisation n’est pas réglée",
        jour,
        debut: null,
        fin: null,
        detail: `Au-delà de ${delais.blocage} jours de retard`,
        href: "/membre/cotisations",
        urgent: true,
      });
    }
  }

  return trierElements([...elements, ...rappels]);
}

async function rappelsAgenda(
  userId: string,
  du: string,
  au: string,
): Promise<ElementAgenda[]> {
  const rows = await prisma.rappel.findMany({
    where: { userId, jour: { gte: jourBase(du), lte: jourBase(au) } },
    select: {
      id: true,
      titre: true,
      note: true,
      jour: true,
      heure: true,
      fait: true,
    },
  });
  return rows.map((r) => ({
    id: `rappel-${r.id}`,
    type: "rappel",
    titre: r.titre,
    jour: toISODate(r.jour),
    debut: r.heure,
    fin: null,
    detail: r.note,
    href: null,
    fait: r.fait,
    rappel: { id: r.id, note: r.note },
  }));
}

export async function getAgendaEquipe(
  userId: string,
  du: string,
  au: string,
): Promise<ElementAgenda[]> {
  const delais = await getDelais();
  const aujourdhui = aujourdhuiISO();
  const periode = { gte: jourBase(du), lte: jourBase(au) };
  const avant = (jours: number) => ({
    gte: jourBase(ajouterJours(du, -jours)),
    lte: jourBase(ajouterJours(au, -jours)),
  });

  const [evenements, factures, retards, rappels, rendezvous] =
    await Promise.all([
      prisma.event.findMany({
        where: { date: periode },
        select: {
          id: true,
          titre: true,
          date: true,
          debut: true,
          fin: true,
          lieu: true,
          format: true,
          cap: true,
          _count: { select: { participants: true } },
        },
      }),
      prisma.invoice.findMany({
        where: { statut: "envoyee", date: avant(delais.reglement) },
        select: {
          id: true,
          numero: true,
          date: true,
          objet: true,
          montant: true,
          devise: true,
          destinataireNom: true,
          member: { select: { nom: true } },
        },
      }),
      delais.restriction === "aucune"
        ? []
        : prisma.member.findMany({
            where: {
              statut: "en_retard",
              jamaisRestreint: false,
              retardDepuis: avant(delais.blocage + 1),
            },
            select: { id: true, nom: true, retardDepuis: true },
          }),
      rappelsAgenda(userId, du, au),
      prisma.rendezvous.findMany({
        where: { annuleLe: null, jour: periode },
        select: {
          id: true,
          jour: true,
          debut: true,
          fin: true,
          motif: true,
          type: { select: { titre: true } },
          user: { select: { nom: true } },
          member: { select: { nom: true } },
        },
      }),
    ]);

  const elements: ElementAgenda[] = [];

  for (const e of evenements) {
    elements.push({
      id: `evenement-${e.id}`,
      type: "evenement",
      titre: e.titre,
      jour: toISODate(e.date),
      debut: e.debut,
      fin: e.fin,
      lieu: e.lieu,
      detail: `${EVENT_FORMAT_LABEL[e.format]} · ${e._count.participants}/${e.cap} inscrits`,
      href: `/admin/evenements/${e.id}`,
    });
  }

  for (const f of factures) {
    const jour = echeanceFacture(toISODate(f.date), delais.reglement);
    elements.push({
      id: `facture-${f.id}`,
      type: "echeance",
      titre: `Facture ${f.numero} · ${nomFacture(f)}`,
      jour,
      debut: null,
      fin: null,
      detail: `${f.objet} · ${fmtMontant(f.montant, f.devise)}`,
      href: `/admin/paiements/${f.id}`,
      urgent: jour < aujourdhui,
    });
  }

  for (const r of rendezvous) {
    elements.push({
      id: `rendezvous-${r.id}`,
      type: "rendezvous",
      titre: `${r.type.titre} · ${r.user.nom}`,
      jour: toISODate(r.jour),
      debut: r.debut,
      fin: r.fin,
      detail: [r.member?.nom, r.motif].filter(Boolean).join(" · ") || null,
      href: "/admin/rendez-vous",
    });
  }

  for (const m of retards) {
    elements.push({
      id: `restriction-${m.id}`,
      type: "echeance",
      titre: `${delais.restriction === "lecture" ? "Lecture seule" : "Accès restreint"} : ${m.nom}`,
      jour: dateRestriction(toISODate(m.retardDepuis!), delais.blocage),
      debut: null,
      fin: null,
      detail: `Cotisation non réglée après ${delais.blocage} jours de retard`,
      href: `/admin/membres/${m.id}`,
      urgent: true,
    });
  }

  return trierElements([...elements, ...rappels]);
}
