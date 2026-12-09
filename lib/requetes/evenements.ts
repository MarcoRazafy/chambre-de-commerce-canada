import "server-only";
import { codeInscription, estCodeInscription, extraireCode } from "@/lib/codes-accueil";
import { prisma } from "@/lib/db";
import { jourBase } from "@/lib/format";
import { EVENT_FORMAT_LABEL, toISODate } from "@/lib/enums";
import type { CanchamEvent, Registration } from "@/lib/types";
import { placesRestantes, type Billet } from "@/lib/billets-evenement";

export async function getEvents(): Promise<CanchamEvent[]> {
  const rows = await prisma.event.findMany({
    include: { _count: { select: { participants: true } } },
    orderBy: { date: "asc" },
  });
  return rows.map((e) => ({
    id: e.id,
    titre: e.titre,
    date: toISODate(e.date),
    lieu: e.lieu,
    format: EVENT_FORMAT_LABEL[e.format],
    cap: e.cap,
    inscrits: e._count.participants,
    payant: e.payant,
    prix: e.prix,
    public: e.public,
    prixPublic: e.prixPublic,
    desc: e.desc,
    photo: e.photo,
    debut: e.debut,
    fin: e.fin,
  }));
}

export async function getBilletsPublics(eventId: string, code: string) {
  const base = codeInscription(extraireCode(code));
  if (!estCodeInscription(base)) return [];
  const [membre, lignes] = await Promise.all([
    prisma.registration.findUnique({
      where: { code: base },
      select: { id: true },
    }),
    prisma.attendee.findMany({
      where: {
        eventId,
        OR: [{ code: base }, { code: { startsWith: `${base}-` } }],
      },
      orderBy: [{ createdAt: "asc" }, { code: "asc" }],
      select: {
        nom: true,
        entreprise: true,
        email: true,
        code: true,
        statut: true,
        montant: true,
        billetNom: true,
      },
    }),
  ]);
  if (membre) return [];
  return lignes.flatMap((l) => (l.code ? [{ ...l, code: l.code }] : []));
}

const versBillet = (b: { id: string; nom: string; prix: number; places: number | null; _count: { participants: number } }): Billet => ({
  id: b.id,
  nom: b.nom,
  prix: b.prix,
  places: b.places,
  restantes: placesRestantes(b, b._count.participants),
});

export async function getEvent(id: string): Promise<CanchamEvent | null> {
  const e = await prisma.event.findUnique({
    where: { id },
    include: {
      _count: { select: { participants: true } },
      programme: { orderBy: { ordre: "asc" } },
      intervenants: { orderBy: { ordre: "asc" } },
      billets: { orderBy: { ordre: "asc" }, select: { id: true, nom: true, prix: true, places: true, public: true, _count: { select: { participants: true } } } },
    },
  });
  if (!e) return null;
  return {
    id: e.id,
    titre: e.titre,
    date: toISODate(e.date),
    lieu: e.lieu,
    format: EVENT_FORMAT_LABEL[e.format],
    cap: e.cap,
    inscrits: e._count.participants,
    payant: e.payant,
    prix: e.prix,
    public: e.public,
    prixPublic: e.prixPublic,
    desc: e.desc,
    photo: e.photo,
    debut: e.debut,
    fin: e.fin,
    pourQui: e.pourQui,
    couleurHaut: e.couleurHaut,
    couleurPied: e.couleurPied,
    couleurPied2: e.couleurPied2,
    billets: {
      membres: e.billets.filter((b) => !b.public).map(versBillet),
      public: e.billets.filter((b) => b.public).map(versBillet),
    },
    programme: e.programme.map((etape) => ({
      heure: etape.heure,
      titre: etape.titre,
      detail: etape.detail,
    })),
    intervenants: e.intervenants.map((i) => ({
      nom: i.nom,
      fonction: i.fonction,
      entreprise: i.entreprise,
      bio: i.bio,
      photo: i.photo,
    })),
  };
}

export async function getRegistrations(
  memberId: string,
): Promise<Registration[]> {
  const rows = await prisma.registration.findMany({
    where: { memberId },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((r) => ({
    eventId: r.eventId,
    memberId: r.memberId,
    code: r.code,
    date: toISODate(r.createdAt),
  }));
}

export async function getRegistration(
  eventId: string,
  memberId: string | null,
): Promise<Registration | null> {
  if (!memberId) return null;
  const r = await prisma.registration.findUnique({
    where: { eventId_memberId: { eventId, memberId } },
  });
  if (!r) return null;
  const lignes = await prisma.attendee.findMany({
    where: {
      eventId,
      OR: [{ code: r.code }, { code: { startsWith: `${r.code}-` } }],
    },
    select: { nom: true, code: true, statut: true },
  });
  const rang = (c: string | null) =>
    c === r.code ? 1 : Number(c?.slice(r.code.length + 1)) || 0;
  lignes.sort((a, b) => rang(a.code) - rang(b.code));
  return {
    eventId: r.eventId,
    memberId: r.memberId,
    code: r.code,
    date: toISODate(r.createdAt),
    representants: lignes.length
      ? lignes.map((l) => ({ nom: l.nom, code: l.code ?? r.code }))
      : [{ nom: "", code: r.code }],
    aValider: lignes.some((l) => l.statut === "a_valider"),
  };
}

export async function getProchainsEvenements(n = 3): Promise<CanchamEvent[]> {
  const rows = await prisma.event.findMany({
    where: { date: { gte: jourBase() }, public: true },
    include: { _count: { select: { participants: true } } },
    orderBy: { date: "asc" },
    take: n,
  });
  return rows.map((e) => ({
    id: e.id,
    titre: e.titre,
    date: toISODate(e.date),
    lieu: e.lieu,
    format: EVENT_FORMAT_LABEL[e.format],
    cap: e.cap,
    inscrits: e._count.participants,
    payant: e.payant,
    prix: e.prix,
    public: e.public,
    prixPublic: e.prixPublic,
    desc: e.desc,
    photo: e.photo,
    debut: e.debut,
    fin: e.fin,
  }));
}

export async function getProchainEvenementIntitule(
  nom: string,
): Promise<CanchamEvent | null> {
  const e = await prisma.event.findFirst({
    where: {
      public: true,
      date: { gte: jourBase() },
      titre: { contains: nom, mode: "insensitive" },
    },
    include: { _count: { select: { participants: true } } },
    orderBy: { date: "asc" },
  });
  if (!e) return null;
  return {
    id: e.id,
    titre: e.titre,
    date: toISODate(e.date),
    lieu: e.lieu,
    format: EVENT_FORMAT_LABEL[e.format],
    cap: e.cap,
    inscrits: e._count.participants,
    payant: e.payant,
    prix: e.prix,
    public: e.public,
    prixPublic: e.prixPublic,
    desc: e.desc,
    photo: e.photo,
    debut: e.debut,
    fin: e.fin,
  };
}

export async function getEntreprisesInscrites(
  eventId: string,
  n = 12,
): Promise<{ noms: string[]; total: number }> {
  const rows = await prisma.attendee.findMany({
    where: { eventId },
    select: { entreprise: true },
    distinct: ["entreprise"],
    orderBy: { entreprise: "asc" },
  });
  const noms = rows.map((r) => r.entreprise);
  return { noms: noms.slice(0, n), total: noms.length };
}
