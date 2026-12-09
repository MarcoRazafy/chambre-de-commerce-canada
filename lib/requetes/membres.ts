import "server-only";
import { getDelais } from "@/lib/delais-chambre";
import type { Delais } from "@/lib/delais";
import { type Formule, HORS_ANNUAIRE } from "@/lib/membership";
import { prisma } from "@/lib/db";
import { critereJoignable } from "@/lib/messagerie";
import { toISODate } from "@/lib/enums";
import type { Contact, Member, Personne, MemberStatus } from "@/lib/types";
import { SELECT_FORMULE } from "@/lib/formules";
import { EQUIPE } from "@/lib/requetes/messagerie";

const membreInclude = { produits: { orderBy: { ordre: "asc" } }, formule: SELECT_FORMULE } as const;

type MembreRow = {
  id: string;
  type: "morale" | "physique";
  nom: string;
  secteur: string;
  ville: string;
  statut: MemberStatus;
  formule: Formule | null;
  adhesion: Date;
  retardDepuis: Date | null;
  jamaisRestreint: boolean;
  activite: string;
  desc: string;
  besoins: string | null;
  interets: string | null;
  statutJuridique: string | null;
  pays: string | null;
  siteweb: string | null;
  motivation: string | null;
  paiementNote: string | null;
  cover: string | null;
  coverX: number;
  coverY: number;
  photo: string | null;
  logo: string | null;
  video: string | null;
  accueilEnCours: boolean;
  produits: {
    id: string;
    label: string;
    type: "produit" | "service";
    description: string | null;
    prix: string | null;
    photos: string[];
  }[];
};

function versMembre(m: MembreRow, delais?: Delais): Member {
  return {
    blocageJours: delais?.blocage,
    restriction: delais?.restriction,
    jamaisRestreint: m.jamaisRestreint,
    id: m.id,
    type: m.type,
    nom: m.nom,
    secteur: m.secteur,
    ville: m.ville,
    statut: m.statut,
    formule: m.formule,
    adhesion: toISODate(m.adhesion),
    retardDepuis: m.retardDepuis ? toISODate(m.retardDepuis) : null,
    activite: m.activite,
    desc: m.desc,
    besoins: m.besoins ?? undefined,
    interets: m.interets ?? undefined,
    statutJuridique: m.statutJuridique ?? undefined,
    pays: m.pays ?? undefined,
    siteweb: m.siteweb ?? undefined,
    motivation: m.motivation ?? undefined,
    paiementNote: m.paiementNote ?? undefined,
    cover: m.cover,
    cadrage: { x: m.coverX, y: m.coverY },
    photo: m.photo,
    logo: m.logo,
    video: m.video,
    accueilEnCours: m.accueilEnCours,
    produits: m.produits.map((p) => ({
      id: p.id,
      label: p.label,
      type: p.type,
      description: p.description,
      prix: p.prix,
      photos: p.photos,
    })),
  };
}

export async function getMembers(): Promise<Member[]> {
  const rows = await prisma.member.findMany({
    include: membreInclude,
    orderBy: { nom: "asc" },
  });
  const delais = await getDelais();
  return rows.map((r) => versMembre(r, delais));
}

export async function getMembresAnnuaire(): Promise<Member[]> {
  const rows = await prisma.member.findMany({
    where: { statut: { notIn: HORS_ANNUAIRE } },
    include: membreInclude,
    orderBy: { nom: "asc" },
  });
  const delais = await getDelais();
  return rows.map((r) => versMembre(r, delais));
}

export async function getMember(id: string): Promise<Member | null> {
  const row = await prisma.member.findUnique({
    where: { id },
    include: membreInclude,
  });
  return row ? versMembre(row, await getDelais()) : null;
}

export async function getMemberStats() {
  const rows = await prisma.member.groupBy({
    by: ["statut"],
    _count: { _all: true },
  });
  const par = (s: string) => rows.find((r) => r.statut === s)?._count._all ?? 0;
  return {
    total: rows.reduce((sum, r) => sum + r._count._all, 0),
    aJour: par("a_jour"),
    enAttente: par("en_attente"),
    enRetard: par("en_retard"),
    candidatures: par("candidature"),
  };
}

export async function getContacts(memberId: string): Promise<Contact[]> {
  const rows = await prisma.user.findMany({
    where: { memberId, role: "membre" },
    orderBy: [{ contactPrincipal: "desc" }, { createdAt: "asc" }],
  });
  return rows.map((u) => ({
    id: u.id,
    nom: u.nom,
    fonction: u.fonction,
    email: u.email,
    tel: u.tel,
    photo: u.photo,
    principal: u.contactPrincipal,
    invitationEnAttente: !u.motDePasse,
  }));
}

export async function getMembresJoignables(
  user: { id: string; memberId: string | null },
  tous = false,
) {
  const [membres, fils] = await Promise.all([
    prisma.member.findMany({
      where: {
        ...(tous ? {} : { statut: { in: ["a_jour", "en_retard"] as const } }),
        ...(user.memberId ? { id: { not: user.memberId } } : {}),
      },
      select: { id: true, nom: true, secteur: true, logo: true, photo: true },
      orderBy: { nom: "asc" },
    }),
    prisma.messageThread.findMany({
      where: {
        type: "individuel",
        equipe: false,
        participants: { some: { userId: user.id } },
      },
      select: {
        participants: {
          where: { userId: { not: user.id } },
          select: { user: { select: { memberId: true } } },
        },
      },
    }),
  ]);

  const dejaEnContact = new Set(
    fils.flatMap((f) => f.participants.map((p) => p.user.memberId)),
  );
  const disponibles = membres.filter((m) => !dejaEnContact.has(m.id));

  const referents = new Map(
    (
      await prisma.user.findMany({
        where: {
          memberId: { in: disponibles.map((m) => m.id) },
          contactPrincipal: true,
        },
        select: { memberId: true, nom: true },
      })
    ).map((u) => [u.memberId, u.nom]),
  );

  return disponibles.map((m) => ({
    id: m.id,
    nom: m.nom,
    secteur: m.secteur,
    vignette: m.photo ?? m.logo,
    referent: referents.get(m.id) ?? null,
  }));
}

export async function getPersonnesJoignables(
  userId: string,
): Promise<Personne[]> {
  const rows = await prisma.user.findMany({
    where: critereJoignable(userId),
    select: {
      id: true,
      nom: true,
      fonction: true,
      photo: true,
      role: true,
      member: { select: { nom: true } },
    },
    orderBy: { nom: "asc" },
  });
  return rows.map((u) => ({
    id: u.id,
    nom: u.nom,
    fonction: u.fonction,
    entreprise: u.member?.nom ?? (u.role === "admin" ? EQUIPE : ""),
    photo: u.photo,
  }));
}
