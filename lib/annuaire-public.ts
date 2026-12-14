import "server-only";

import { adresseOuSite } from "@/lib/adresse-chambre";
import type { CadreLogo } from "@/lib/cadre-logo";
import { cadreChambre } from "@/lib/cadre-public";
import { avecChambre, chambreDuSlug } from "@/lib/chambre-courante";
import type { CouleursPage } from "@/lib/couleurs-evenement";
import { prismaSysteme } from "@/lib/db";
import type { ProfilChambre } from "@/lib/profil-chambre-defauts";
import { getMember, getMembresAnnuaire } from "@/lib/requetes/membres";
import type { Member } from "@/lib/types";

export type MembrePublic = Pick<
  Member,
  "id" | "type" | "nom" | "secteur" | "ville" | "pays" | "activite" | "desc" | "produits" | "siteweb" | "cover" | "cadrage" | "photo" | "logo" | "adhesion"
>;

export type CadrePublic = { chambreId: string; slug: string; profil: ProfilChambre; cadreLogo: CadreLogo | null; tailleLogo: number; nomLogo: boolean; couleurs: CouleursPage; fond: string | null };

const versPublic = (m: Member): MembrePublic => ({
  id: m.id,
  type: m.type,
  nom: m.nom,
  secteur: m.secteur,
  ville: m.ville,
  pays: m.pays,
  activite: m.activite,
  desc: m.desc,
  produits: m.produits.map((p) => ({ id: p.id, label: p.label, type: p.type, description: p.description, prix: p.prix, photos: p.photos })),
  siteweb: m.siteweb,
  cover: m.cover,
  cadrage: m.cadrage,
  photo: m.photo,
  logo: m.logo,
  adhesion: m.adhesion,
});

async function cadre(chambreId: string, slug: string): Promise<CadrePublic> {
  return { chambreId, slug, ...(await cadreChambre()) };
}

async function chambre(slug: string): Promise<{ chambreId: string; slug: string } | null> {
  const s = slug.trim().toLowerCase();
  if (!/^[a-z0-9-]{1,63}$/.test(s)) return null;
  const chambreId = await chambreDuSlug(s);
  return chambreId ? { chambreId, slug: s } : null;
}

export async function annuairePublic(slug: string): Promise<(CadrePublic & { membres: MembrePublic[] }) | null> {
  const c = await chambre(slug);
  if (!c) return null;
  return avecChambre(c.chambreId, async () => {
    const [cadreChambre, membres] = await Promise.all([cadre(c.chambreId, c.slug), getMembresAnnuaire()]);
    return { ...cadreChambre, membres: membres.filter((m) => m.statut === "a_jour").map(versPublic) };
  });
}

export async function membrePublic(slug: string, id: string): Promise<(CadrePublic & { membre: MembrePublic }) | null> {
  const c = await chambre(slug);
  if (!c || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  return avecChambre(c.chambreId, async () => {
    const m = await getMember(id);
    if (!m || m.statut !== "a_jour") return null;
    return { ...(await cadre(c.chambreId, c.slug)), membre: versPublic(m) };
  });
}

export async function lienAnnuairePublic(chambreId: string): Promise<string | null> {
  const c = await prismaSysteme.chambre.findUnique({ where: { id: chambreId }, select: { slug: true } });
  const base = c ? await adresseOuSite(chambreId, "client") : null;
  return base && c ? `${base}/c/${c.slug}/annuaire` : null;
}
