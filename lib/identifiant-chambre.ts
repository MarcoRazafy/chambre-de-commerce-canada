import "server-only";

import { prismaSysteme as db } from "@/lib/db";
import { slugValide } from "@/lib/hote-chambre";

const versIdentifiant = (nom: string) =>
  nom
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/, "");

/** Identifiant d'adresse libre tiré du nom de la Chambre (« Chambre de Québec » → chambre-de-quebec, puis -2, -3…) */
export async function identifiantLibre(nom: string): Promise<string> {
  const base = slugValide(versIdentifiant(nom)) ? versIdentifiant(nom) : `chambre-${versIdentifiant(nom) || "nouvelle"}`.slice(0, 50).replace(/-+$/, "");
  for (let i = 1; i < 50; i++) {
    const essai = i === 1 ? base : `${base}-${i}`;
    if (slugValide(essai) && !(await db.chambre.findUnique({ where: { slug: essai }, select: { id: true } }))) return essai;
  }
  return `${base}-${Date.now().toString(36)}`;
}
