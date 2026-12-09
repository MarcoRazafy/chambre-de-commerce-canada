import "server-only";
import { getProfilChambre } from "@/lib/profil-chambre";
import type { ProfilChambre } from "@/lib/profil-chambre-defauts";
import type { EmplacementOffre } from "@/lib/offres";
import { prisma } from "@/lib/db";
import type { CanchamService, Offer } from "@/lib/types";

const CHAMPS_MEMBRE_OFFRE = {
  nom: true,
  cover: true,
  coverX: true,
  coverY: true,
  secteur: true,
  ville: true,
  logo: true,
  siteweb: true,
  users: {
    where: { contactPrincipal: true },
    take: 1,
    select: { nom: true, fonction: true, email: true, tel: true },
  },
} as const;

export async function getOffers(): Promise<Offer[]> {
  const rows = await prisma.offer.findMany({
    include: { member: { select: CHAMPS_MEMBRE_OFFRE } },
    orderBy: { createdAt: "desc" },
  });
  const profil = await getProfilChambre();
  return rows.map((o) => versOffre(o, profil));
}

export async function getDernieresOffres(
  n = 3,
  lieu: Exclude<EmplacementOffre, "partout"> = "tableau_de_bord",
): Promise<Offer[]> {
  const rows = await prisma.offer.findMany({
    where: { emplacement: { in: [lieu, "partout"] } },
    include: { member: { select: CHAMPS_MEMBRE_OFFRE } },
    orderBy: { createdAt: "desc" },
    take: n,
  });
  const profil = await getProfilChambre();
  return rows.map((o) => versOffre(o, profil));
}

function versOffre(o: {
  id: string;
  memberId: string | null;
  titre: string;
  desc: string;
  image: string | null;
  lien: string | null;
  prix: string | null;
  emplacement: EmplacementOffre;
  member: {
    nom: string;
    cover: string | null;
    coverX: number;
    coverY: number;
    secteur: string;
    ville: string;
    logo: string | null;
    siteweb: string | null;
    users: {
      nom: string;
      fonction: string;
      email: string;
      tel: string | null;
    }[];
  } | null;
}, profil: ProfilChambre): Offer {
  if (!o.member) {
    return {
      id: o.id,
      membreId: null,
      membre: profil.nom || "La Chambre",
      titre: o.titre,
      desc: o.desc,
      image: o.image,
      cover: o.image,
      lien: o.lien,
      prix: o.prix,
      emplacement: o.emplacement,
      membreSecteur: "Chambre de commerce",
      membreVille: profil.adresse,
      membreLogo: profil.logo,
      membreSite: profil.site,
      contact: {
        nom: "Équipe de la Chambre",
        fonction: profil.nom,
        email: profil.email,
        tel: profil.telephone,
      },
    };
  }
  return {
    id: o.id,
    membreId: o.memberId,
    membre: o.member.nom,
    titre: o.titre,
    desc: o.desc,
    image: o.image,
    cover: o.image ?? o.member.cover,
    cadrage:
      !o.image && o.member.cover
        ? { x: o.member.coverX, y: o.member.coverY }
        : undefined,
    lien: o.lien,
    prix: o.prix,
    emplacement: o.emplacement,
    membreSecteur: o.member.secteur,
    membreVille: o.member.ville,
    membreLogo: o.member.logo,
    membreSite: o.member.siteweb,
    contact: o.member.users[0] ?? null,
  };
}

export async function getServices(): Promise<CanchamService[]> {
  const rows = await prisma.canchamService.findMany({
    orderBy: { ordre: "asc" },
  });
  return rows.map((s) => ({
    id: s.id,
    titre: s.titre,
    desc: s.desc,
    type: s.type,
    prix: s.prix,
    icon: s.icon,
    image: s.image,
    lien: s.lien,
  }));
}
