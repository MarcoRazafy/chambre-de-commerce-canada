"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { RESOURCE_CAT_DB } from "@/lib/enums";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { jourBase } from "@/lib/format";
import { exigerEquipe } from "@/lib/autorisations";
import { getCurrentUser } from "@/lib/session";
import { verifierAcces } from "@/lib/acces-ressources";
import { FichierRefuse, couvertureDepuisBloc, couvertureDepuisPage, effacerRessource, menageBlocs, recevoirFichierBloc, recevoirRessource, type FichierRecu } from "@/lib/stockage-ressources";
import { ImageRefusee, enregistrerImage } from "@/lib/uploads";
import { envoiEnAttente, fichierRecu } from "@/lib/televersements";
import { blocsEnregistres, estJeton, etiquettePage, fichiersDesBlocs, lireBlocs, type Bloc } from "@/lib/blocs";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { ResourceCategory, Space } from "@/lib/types";
import { ORDRE_RESSOURCES } from "@/lib/requetes/ressources";
import { acteurEquipe, prochainRang, revalideTout, texte } from "@/lib/actions/contenu/commun";

export async function enregistrerRessource(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "resourceId");
  const retour = id
    ? `/admin/ressources/${id}/modifier`
    : "/admin/ressources/nouvelle";

  const titre = texte(formData, "titre");
  const description = texte(formData, "description").slice(0, 600) || null;
  const cat = RESOURCE_CAT_DB[texte(formData, "cat") as ResourceCategory];
  const type = texte(formData, "type") === "payant" ? "payant" : "gratuit";
  const prix = type === "payant" ? Math.round(Number(formData.get("prix"))) : 0;
  const fichier = await fichierRecu(formData.get("fichier"));
  const dossierId = texte(formData, "dossier") || null;

  if (!titre) redirectWithErreur(retour, "Le titre est obligatoire.");
  if (!cat) redirectWithErreur(retour, "Catégorie inconnue.");
  if (type === "payant" && (!Number.isFinite(prix) || prix <= 0)) {
    redirectWithErreur(retour, "Indiquez le prix d’une ressource payante.");
  }
  if (!id && !fichier) {
    redirectWithErreur(retour, "Joignez le fichier de la ressource.");
  }
  if (dossierId) {
    const existe = await prisma.dossierRessource.count({
      where: { id: dossierId },
    });
    if (!existe) redirectWithErreur(retour, "Ce dossier n’existe plus.");
  }

  const avant = id
    ? await prisma.resource.findUnique({
        where: { id },
        select: { dossierId: true },
      })
    : null;
  const arrive = !avant || avant.dossierId !== dossierId;
  const r = id
    ? await prisma.resource.update({
        where: { id },
        data: {
          titre,
          description,
          cat,
          type,
          prix,
          dossierId,
          ...(arrive ? { ordre: await prochainRang(dossierId) } : {}),
        },
      })
    : await prisma.resource.create({
        data: {
          titre,
          description,
          cat,
          type,
          prix,
          dossierId,
          ordre: await prochainRang(dossierId),
          fmt: "pdf",
          taille: "—",
          date: jourBase(),
        },
      });

  if (fichier) {
    try {
      const recu = await recevoirRessource(r.id, fichier);
      await prisma.resource.update({
        where: { id: r.id },
        data: {
          fmt: recu.fmt,
          fichier: recu.fichier,
          pages: recu.pages,
          taille: recu.taille,
          cover: await couvertureDuContenu(r.id, recu.fmt, formData),
        },
      });
    } catch (e) {
      if (!(e instanceof FichierRefuse)) throw e;
      if (!id) {
        await prisma.resource.delete({ where: { id: r.id } });
        redirectWithErreur("/admin/ressources/nouvelle", e.message);
      }
      await prisma.resource.update({
        where: { id: r.id },
        data: { fichier: null, pages: null },
      });
      redirectWithErreur(retour, e.message);
    }
  }

  await prisma.auditLog.create({
    data: {
      action: id ? "ressource_modifiee" : "ressource_ajoutee",
      entite: "Resource",
      entiteId: r.id,
      acteur: await acteurEquipe(),
      detail: `« ${titre} »${fichier ? ` · fichier ${fichier.name}` : ""}.`,
    },
  });

  revalideTout();
  redirectWithFlash(
    "/admin/ressources",
    id ? `« ${titre} » mise à jour` : `« ${titre} » ajoutée à la bibliothèque`,
  );
}

async function numeroter(ids: string[]) {
  await prisma.$transaction(
    ids.map((id, rang) =>
      prisma.resource.update({ where: { id }, data: { ordre: rang + 1 } }),
    ),
  );
}

export async function deplacerRessource(
  id: string,
  vers: "premier" | "dernier",
) {
  await exigerEquipe();
  const r = await prisma.resource.findUnique({
    where: { id },
    select: { dossierId: true },
  });
  if (!r) return;

  const autres = (
    await prisma.resource.findMany({
      where: { dossierId: r.dossierId, NOT: { id } },
      orderBy: ORDRE_RESSOURCES,
      select: { id: true },
    })
  ).map((x) => x.id);
  await numeroter(vers === "premier" ? [id, ...autres] : [...autres, id]);
  revalideTout();
}

export async function ordonnerRessources(ids: string[]) {
  await exigerEquipe();
  if (!Array.isArray(ids) || !ids.length || ids.length > 500) return;

  const premiere = await prisma.resource.findUnique({
    where: { id: String(ids[0]) },
    select: { dossierId: true },
  });
  if (!premiere) return;

  const duDossier = (
    await prisma.resource.findMany({
      where: { dossierId: premiere.dossierId },
      orderBy: ORDRE_RESSOURCES,
      select: { id: true },
    })
  ).map((x) => x.id);
  const connues = new Set(duDossier);
  const voulues = [...new Set(ids.map(String))].filter((id) => connues.has(id));
  const placees = new Set(voulues);

  await numeroter([...voulues, ...duDossier.filter((id) => !placees.has(id))]);
  revalideTout();
}

export async function terminerRessource(formData: FormData) {
  const resourceId = texte(formData, "resourceId");
  const user = await getCurrentUser("membre");
  if (!(await verifierAcces(resourceId)).ok) {
    redirectWithErreur("/membre/ressources", "Ressource introuvable.");
  }

  try {
    await prisma.lectureRessource.create({
      data: { userId: user.id, resourceId },
    });
  } catch (e) {
    if ((e as { code?: string }).code !== "P2002") throw e;
  }

  const r = await prisma.resource.findUnique({
    where: { id: resourceId },
    select: { dossierId: true },
  });
  revalidatePath("/membre/ressources");
  redirectWithFlash(
    r?.dossierId
      ? `/membre/ressources?dossier=${r.dossierId}`
      : "/membre/ressources",
    "Étape terminée",
  );
}

async function couvertureDuContenu(
  id: string,
  fmt: FichierRecu["fmt"],
  formData: FormData,
): Promise<string | null> {
  try {
    const source =
      fmt === "video"
        ? formData.get("couvertureVideo")
        : new File(
            [new Uint8Array(await couvertureDepuisPage(id))],
            "couverture.jpg",
            {
              type: "image/jpeg",
            },
          );
    return await enregistrerImage(source, {
      prefixe: `ressource-${id}`,
      largeur: 800,
    });
  } catch (e) {
    if (e instanceof ImageRefusee) return null;
    throw e;
  }
}

export async function enregistrerPageRessource(formData: FormData): Promise<{
  erreur: string;
  renvoyer?: boolean;
}> {
  await exigerEquipe();
  const id = texte(formData, "resourceId");

  const titre = texte(formData, "titre").slice(0, 200);
  const description = texte(formData, "description").slice(0, 600) || null;
  const cat = RESOURCE_CAT_DB[texte(formData, "cat") as ResourceCategory];
  const type: "payant" | "gratuit" =
    texte(formData, "type") === "payant" ? "payant" : "gratuit";
  const prix = type === "payant" ? Math.round(Number(formData.get("prix"))) : 0;
  const dossierId = texte(formData, "dossier") || null;

  if (!titre) return { erreur: "Donnez un titre à la page." };
  if (!cat) return { erreur: "Catégorie inconnue." };
  if (type === "payant" && (!Number.isFinite(prix) || prix <= 0)) {
    return { erreur: "Indiquez le prix d’une ressource payante." };
  }

  let saisie: unknown;
  try {
    saisie = JSON.parse(String(formData.get("contenu") ?? ""));
  } catch {
    return { erreur: "Le contenu de la page est illisible." };
  }
  const lecture = lireBlocs(saisie);
  if (lecture.erreur !== undefined) return { erreur: lecture.erreur };
  if (!lecture.blocs.length) {
    return { erreur: "La page est vide : ajoutez-y au moins un bloc." };
  }

  if (dossierId) {
    const existe = await prisma.dossierRessource.count({
      where: { id: dossierId },
    });
    if (!existe) return { erreur: "Ce dossier n’existe plus." };
  }

  const avant = id
    ? await prisma.resource.findUnique({
        where: { id },
        select: { fmt: true, contenu: true, dossierId: true, cover: true },
      })
    : null;
  if (id && !avant) return { erreur: "Cette ressource n’existe plus." };
  if (avant && avant.fmt !== "page") {
    return {
      erreur:
        "Cette ressource est un fichier : elle ne se modifie pas dans l’éditeur de page.",
    };
  }

  const dejaLa = avant ? fichiersDesBlocs(blocsEnregistres(avant.contenu)) : [];
  for (const fichier of fichiersDesBlocs(lecture.blocs)) {
    const connu = estJeton(fichier)
      ? Boolean(await envoiEnAttente(fichier))
      : dejaLa.includes(fichier);
    if (!connu) {
      return {
        erreur:
          "Un fichier de la page n’est pas arrivé : choisissez-le de nouveau, puis enregistrez.",
      };
    }
  }

  const arrive = !avant || avant.dossierId !== dossierId;
  const champs = {
    titre,
    description,
    cat,
    type,
    prix,
    dossierId,
    ...(arrive ? { ordre: await prochainRang(dossierId) } : {}),
  };
  const rid = avant
    ? id
    : (
        await prisma.resource.create({
          data: {
            ...champs,
            fmt: "page",
            taille: "Page",
            date: jourBase(),
            contenu: [],
          },
          select: { id: true },
        })
      ).id;

  const blocs: Bloc[] = [];
  try {
    for (const b of lecture.blocs) {
      if (b.type === "photo" && estJeton(b.fichier)) {
        const fichier = await recevoirFichierBloc(rid, "photo", b.fichier);
        blocs.push({ ...b, fichier });
      } else if (
        b.type === "video" &&
        b.source === "fichier" &&
        estJeton(b.fichier)
      ) {
        const fichier = await recevoirFichierBloc(rid, "video", b.fichier);
        blocs.push({ ...b, fichier });
      } else {
        blocs.push(b);
      }
    }
  } catch (e) {
    if (!(e instanceof FichierRefuse)) throw e;
    if (avant) {
      await menageBlocs(rid, dejaLa);
    } else {
      await prisma.resource.delete({ where: { id: rid } });
      await effacerRessource(rid);
    }
    return { erreur: e.message, renvoyer: true };
  }

  let cover = avant?.cover ?? null;
  try {
    const envoyee = await enregistrerImage(formData.get("couverture"), {
      prefixe: `ressource-${rid}`,
      largeur: 800,
    });
    if (envoyee) cover = envoyee;
    else if (formData.get("retirerCouverture")) cover = null;
    else if (!cover) {
      const photo = blocs.find((b) => b.type === "photo");
      if (photo) {
        cover = await enregistrerImage(
          new File(
            [new Uint8Array(await couvertureDepuisBloc(rid, photo.fichier))],
            "couverture.jpg",
            { type: "image/jpeg" },
          ),
          { prefixe: `ressource-${rid}`, largeur: 800 },
        );
      }
    }
  } catch (e) {
    if (!(e instanceof ImageRefusee)) throw e;
  }

  await prisma.resource.update({
    where: { id: rid },
    data: {
      ...champs,
      contenu: blocs as unknown as Prisma.InputJsonValue,
      taille: etiquettePage(blocs),
      cover,
    },
  });
  await menageBlocs(rid, fichiersDesBlocs(blocs));

  await prisma.auditLog.create({
    data: {
      action: avant ? "ressource_modifiee" : "ressource_ajoutee",
      entite: "Resource",
      entiteId: rid,
      acteur: await acteurEquipe(),
      detail: `« ${titre} » · page de ${blocs.length} bloc${blocs.length > 1 ? "s" : ""}.`,
    },
  });

  revalideTout();
  redirectWithFlash(
    `/admin/ressources${dossierId ? `?dossier=${dossierId}` : ""}`,
    avant
      ? `« ${titre} » mise à jour`
      : `« ${titre} » ajoutée à la bibliothèque`,
  );
}

export async function deleteResource(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "resourceId");
  const r = await prisma.resource.findUnique({
    where: { id },
    select: { titre: true },
  });
  if (!r) redirectWithErreur("/admin/ressources", "Ressource introuvable.");

  await prisma.auditLog.create({
    data: {
      action: "ressource_supprimee",
      entite: "Resource",
      entiteId: id,
      acteur: await acteurEquipe(),
      detail: `« ${r.titre} » et ses fichiers.`,
    },
  });
  await prisma.resource.delete({ where: { id } });
  await effacerRessource(id);
  revalideTout();
  redirectWithFlash("/admin/ressources", `« ${r.titre} » retirée`);
}

export async function downloadResource(formData: FormData) {
  const id = texte(formData, "resourceId");
  const space = (texte(formData, "space") || "membre") as Space;
  const r = await prisma.resource.findUnique({ where: { id } });
  if (!r) redirectWithErreur(`/${space}/ressources`, "Ressource introuvable.");

  const user = await getCurrentUser(space);
  await prisma.auditLog.create({
    data: {
      action: "ressource_achetee",
      entite: "Resource",
      entiteId: id,
      acteur: user.nom,
      detail: r.titre,
    },
  });

  revalideTout();
  redirectWithFlash(
    `/${space}/ressources`,
    `Demande d’achat consignée pour « ${r.titre} » — le paiement en ligne n’est pas branché`,
  );
}
