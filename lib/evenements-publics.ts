import "server-only";

import type { EtapeProgramme, Intervenant } from "@/lib/types";
import { adresseOuSite } from "@/lib/adresse-chambre";
import { avecChambre, chambreDuSlug } from "@/lib/chambre-courante";
import { prisma, prismaSysteme } from "@/lib/db";
import { EVENT_FORMAT_LABEL } from "@/lib/enums";
import { getProfilChambre } from "@/lib/profil-chambre";
import { estTermine } from "@/lib/presences";
import { compteStripeActif } from "@/lib/encaissement-stripe";
import type { ProfilChambre } from "@/lib/profil-chambre-defauts";
import { CHAMPS_PAGES, couleursPages, type CouleursPage } from "@/lib/couleurs-evenement";
import { cadreVisible, type CadreLogo } from "@/lib/cadre-logo";
import { placesRestantes, type Billet } from "@/lib/billets-evenement";
import { LOGO_EVENEMENTS, tailleLogo } from "@/lib/taille-logo";
import { getFuseau } from "@/lib/fuseau-chambre";
import { mentionFuseau } from "@/lib/fuseau";
import { urlPublique } from "@/lib/courriel";
import { descriptionApercu, messageCourt, messagePartage, tarifPartage, type InfosPartage } from "@/lib/partage-evenement";

const CHAMPS = { id: true, titre: true, date: true, lieu: true, format: true, desc: true, photo: true, debut: true, fin: true, payant: true, prixPublic: true, pourQui: true } as const;

export type EvenementPublic = {
  id: string;
  titre: string;
  date: Date;
  lieu: string;
  format: string;
  desc: string;
  photo: string | null;
  debut: string | null;
  fin: string | null;
  payant: boolean;
  prixPublic: number;
  pourQui: string | null;
};

export const couleursChambre = async (): Promise<CouleursPage> => couleursPages(await prisma.profilChambre.findFirst({ select: CHAMPS_PAGES }));

const versPublic = (e: { format: keyof typeof EVENT_FORMAT_LABEL } & Omit<EvenementPublic, "format">): EvenementPublic => ({ ...e, format: EVENT_FORMAT_LABEL[e.format] });

export async function pagePublique(slug: string): Promise<{ chambreId: string; slug: string; profil: ProfilChambre; cadreLogo: CadreLogo | null; tailleLogo: number; nomLogo: boolean; couleurs: CouleursPage; fond: string | null; aVenir: EvenementPublic[]; passes: EvenementPublic[] } | null> {
  const s = slug.trim().toLowerCase();
  if (!/^[a-z0-9-]{1,63}$/.test(s)) return null;
  const chambreId = await chambreDuSlug(s);
  if (!chambreId) return null;
  return avecChambre(chambreId, async () => {
    const debutJour = new Date(new Date().toISOString().slice(0, 10));
    const [profil, couleurs, reglages, aVenir, passes] = await Promise.all([
      getProfilChambre(),
      couleursChambre(),
      prisma.profilChambre.findFirst({ select: { tailleLogoEvenements: true, nomLogoEvenements: true, imagePagesPubliques: true } }),
      prisma.event.findMany({ where: { public: true, date: { gte: debutJour } }, orderBy: { date: "asc" }, select: CHAMPS }),
      prisma.event.findMany({ where: { public: true, date: { lt: debutJour } }, orderBy: { date: "desc" }, take: 9, select: CHAMPS }),
    ]);
    return { chambreId, slug: s, profil, cadreLogo: await cadreVisible(profil.logo), tailleLogo: tailleLogo(reglages?.tailleLogoEvenements, LOGO_EVENEMENTS), nomLogo: reglages?.nomLogoEvenements ?? true, couleurs, fond: reglages?.imagePagesPubliques || null, aVenir: aVenir.map(versPublic), passes: passes.map(versPublic) };
  });
}

export async function evenementPublic(chambreId: string, id: string): Promise<EvenementPublic | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  const e = await avecChambre(chambreId, () => prisma.event.findFirst({ where: { id, public: true }, select: CHAMPS }));
  return e ? versPublic(e) : null;
}

/** Déroulé et intervenants d'un événement public */
export async function deroulePublic(chambreId: string, id: string): Promise<{ programme: EtapeProgramme[]; intervenants: Intervenant[] }> {
  return avecChambre(chambreId, async () => {
    const e = await prisma.event.findFirst({
      where: { id, public: true },
      select: {
        programme: { orderBy: { ordre: "asc" }, select: { heure: true, titre: true, detail: true } },
        intervenants: { orderBy: { ordre: "asc" }, select: { nom: true, fonction: true, entreprise: true, bio: true, photo: true } },
      },
    });
    return { programme: e?.programme ?? [], intervenants: e?.intervenants ?? [] };
  });
}

export async function lienPagePublique(chambreId: string): Promise<string | null> {
  const c = await prismaSysteme.chambre.findUnique({ where: { id: chambreId }, select: { slug: true } });
  const base = c ? await adresseOuSite(chambreId, "client") : null;
  return base && c ? `${base}/c/${c.slug}/evenements` : null;
}

export async function ouvertureInscription(chambreId: string, id: string): Promise<{ restantes: number; afficherPlaces: boolean; termine: boolean; enLigne: boolean; billets: Billet[] }> {
  return avecChambre(chambreId, async () => {
    const e = await prisma.event.findFirst({
      where: { id, public: true },
      select: {
        cap: true,
        date: true,
        fin: true,
        prixPublic: true,
        placesPubliques: true,
        _count: { select: { participants: true } },
        billets: { where: { public: true }, orderBy: { ordre: "asc" }, select: { id: true, nom: true, prix: true, places: true, _count: { select: { participants: true } } } },
      },
    });
    if (!e) return { restantes: 0, afficherPlaces: true, termine: true, enLigne: false, billets: [] };
    const billets = e.billets.map((b) => ({ id: b.id, nom: b.nom, prix: b.prix, places: b.places, restantes: placesRestantes(b, b._count.participants) }));
    return {
      restantes: Math.max(0, e.cap - e._count.participants),
      afficherPlaces: e.placesPubliques,
      termine: estTermine(e, await getFuseau()),
      enLigne: billets.some((b) => b.prix > 0) && Boolean(await compteStripeActif()),
      billets,
    };
  });
}

export const dateLongue = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export type PartageEvenement = { titre: string; message: string; court: string; url: string; description: string };

export async function partagePourEvenement(chambreId: string, id: string): Promise<PartageEvenement | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  return avecChambre(chambreId, async () => {
    const e = await prisma.event.findFirst({
      where: { id, public: true },
      select: { titre: true, date: true, debut: true, fin: true, lieu: true, desc: true, billets: { select: { prix: true, public: true } } },
    });
    const c = await prismaSysteme.chambre.findUnique({ where: { id: chambreId }, select: { slug: true } });
    if (!e || !c) return null;
    const chemin = `/c/${c.slug}/evenements/${id}`;
    const base = await adresseOuSite(chambreId, "client");
    const url = base ? `${base}${chemin}` : await urlPublique(chemin);
    const infos: InfosPartage = {
      titre: e.titre,
      date: e.date.toISOString().slice(0, 10),
      debut: e.debut,
      fin: e.fin,
      lieu: e.lieu,
      heure: mentionFuseau(await getFuseau()),
      tarif: tarifPartage(e.billets.filter((b) => b.public), e.billets.filter((b) => !b.public)),
    };
    return { titre: e.titre, message: messagePartage(infos, url), court: messageCourt(infos), url, description: descriptionApercu(infos, e.desc) };
  });
}
