import "server-only";
import { HORS_ANNUAIRE } from "@/lib/membership";
import { prisma } from "@/lib/db";
import { utilisateurConnecte } from "@/lib/session";
import { nomFacture } from "@/lib/factures";
import { toISODate } from "@/lib/enums";
import type { Space } from "@/lib/types";
import { visibiliteRessources } from "@/lib/requetes/ressources";

export interface ResultatRecherche {
  type:
    "membre" | "contact" | "evenement" | "actualite" | "ressource" | "facture";
  id: string;
  titre: string;
  detail: string;
  href: string;
}

export async function rechercher(
  q: string,
  space: Space,
): Promise<ResultatRecherche[]> {
  const terme = q.trim();
  if (terme.length < 2) return [];

  const like = { contains: terme, mode: "insensitive" } as const;
  const base = space === "admin" ? "/admin" : "/membre";

  const admin = space === "admin";
  const visibles = await visibiliteRessources(await utilisateurConnecte());
  const [membres, evenements, ressources, contacts, factures] =
    await Promise.all([
      prisma.member.findMany({
        where: {
          ...(space === "admin" ? {} : { statut: { notIn: HORS_ANNUAIRE } }),
          OR: [
            { nom: like },
            { secteur: like },
            { ville: like },
            { activite: like },
            { desc: like },
          ],
        },
        select: { id: true, nom: true, secteur: true, ville: true },
        take: 8,
        orderBy: { nom: "asc" },
      }),
      prisma.event.findMany({
        where: { OR: [{ titre: like }, { lieu: like }, { desc: like }] },
        select: { id: true, titre: true, lieu: true, date: true },
        take: 8,
        orderBy: { date: "desc" },
      }),
      prisma.resource.findMany({
        where: { ...visibles, titre: like },
        select: { id: true, titre: true, taille: true, type: true },
        take: 8,
        orderBy: { date: "desc" },
      }),
      admin
        ? prisma.user.findMany({
            where: {
              role: "membre",
              memberId: { not: null },
              OR: [{ nom: like }, { email: like }, { tel: like }],
            },
            select: {
              id: true,
              nom: true,
              fonction: true,
              email: true,
              memberId: true,
              member: { select: { nom: true } },
            },
            take: 8,
            orderBy: { nom: "asc" },
          })
        : Promise.resolve([]),
      admin
        ? prisma.invoice.findMany({
            where: {
              OR: [
                { numero: like },
                { objet: like },
                { member: { nom: like } },
                { destinataireNom: like },
              ],
            },
            select: {
              id: true,
              numero: true,
              objet: true,
              statut: true,
              destinataireNom: true,
              member: { select: { nom: true } },
            },
            take: 8,
            orderBy: { date: "desc" },
          })
        : Promise.resolve([]),
    ]);

  return [
    ...membres.map((m) => ({
      type: "membre" as const,
      id: m.id,
      titre: m.nom,
      detail: `${m.secteur} · ${m.ville}`,
      href:
        space === "admin"
          ? `/admin/membres/${m.id}`
          : `/membre/annuaire/${m.id}`,
    })),
    ...evenements.map((e) => ({
      type: "evenement" as const,
      id: e.id,
      titre: e.titre,
      detail: `${e.lieu} · ${toISODate(e.date)}`,
      href: `${base}/evenements/${e.id}`,
    })),
    ...ressources.map((r) => ({
      type: "ressource" as const,
      id: r.id,
      titre: r.titre,
      detail: `${r.taille} · ${r.type === "payant" ? "payante" : "incluse"}`,
      href: admin ? `/admin/ressources/${r.id}/modifier` : `${base}/ressources`,
    })),
    ...contacts.map((c) => ({
      type: "contact" as const,
      id: c.id,
      titre: c.nom,
      detail: `${c.fonction} · ${c.member?.nom ?? "—"} · ${c.email}`,
      href: `/admin/membres/${c.memberId}`,
    })),
    ...factures.map((f) => ({
      type: "facture" as const,
      id: f.id,
      titre: `${f.numero} · ${nomFacture(f)}`,
      detail: `${f.objet} · ${f.statut === "payee" ? "payée" : "à régler"}`,
      href: `/admin/paiements/${f.id}`,
    })),
  ];
}
