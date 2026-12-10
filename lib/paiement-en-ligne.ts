import "server-only";

import { networkInterfaces } from "node:os";
import { headers } from "next/headers";
import type { Prisma } from "@/lib/generated/prisma/client";
import { adresseDeLaChambre } from "@/lib/adresse-chambre";
import { CHAMBRE_PRINCIPALE, chambreCourante } from "@/lib/chambre-courante";
import { compteStripeActif, ouvrirChezStripe } from "@/lib/encaissement-stripe";
import { clesPaypal, creerCommandePaypal, devisePaypal } from "@/lib/paypal";
import { utilisateurConnecte } from "@/lib/session";
import { prisma } from "@/lib/db";
import { referenceReglement } from "@/lib/reglements";
import { marqueLocale, versRelais } from "@/lib/retour-paiement";
import { baseSite } from "@/lib/site";
import type { ModeReglement } from "@/lib/modes-reglement";
import {
  lienDirectPortefeuille,
  ouvrirPaiement,
  type ModePaiement,
} from "@/lib/vanillapay";
import { prefixeNumeros } from "@/lib/prefixe-numeros";

function basePrestataire(): string {
  const domaine = process.env.DOMAINE_PRINCIPAL?.trim().toLowerCase();
  return domaine ? `https://${domaine}` : baseSite();
}

async function baseRetour(): Promise<string> {
  if (process.env.NODE_ENV === "production") {
    return (await adresseDeLaChambre(await chambreCourante())) ?? basePrestataire();
  }
  const h = await headers();
  const hote = h.get("x-forwarded-host") ?? h.get("host");
  if (!hote) return basePrestataire();
  const protocole =
    h.get("x-forwarded-proto") ??
    (/^(localhost|127\.0\.0\.1)(:|$)/.test(hote) ? "http" : "https");
  return `${protocole}://${hote}`;
}

function adresseReseau(): string | null {
  for (const cartes of Object.values(networkInterfaces())) {
    for (const carte of cartes ?? []) {
      if (carte.family === "IPv4" && !carte.internal) return carte.address;
    }
  }
  return null;
}

async function adresseRetour(
  chemin: string,
  portefeuille?: ModeReglement,
): Promise<string> {
  const base = await baseRetour();
  if (
    process.env.NODE_ENV !== "production" &&
    portefeuille === "orange_money"
  ) {
    const { hostname, port } = new URL(base);
    const marque = marqueLocale(hostname);
    const ip = marque ? adresseReseau() : null;
    if (marque && ip) {
      return `http://${ip}${port ? `:${port}` : ""}${versRelais(chemin, marque)}`;
    }
  }
  return `${base}${versRelais(chemin)}`;
}

export async function ouvrirChezLePrestataire(
  p: {
    id: string;
    montant: number;
    numeroFacture: string | null;
    portefeuille?: ModeReglement;
  },
  mode: ModePaiement,
  detail?: Prisma.InputJsonValue,
  cheminRetour: (reference: string) => string = (reference) =>
    `/membre/cotisations/retour?ref=${encodeURIComponent(reference)}`,
): Promise<{ url: string } | { raison: string }> {
  const compte = mode === "international" ? await compteStripeActif() : null;
  const chambreId = await chambreCourante();
  if (!compte && chambreId !== CHAMBRE_PRINCIPALE) {
    return { raison: "Le paiement en ligne n’est pas encore disponible : choisissez un autre moyen." };
  }

  const reference = referenceReglement(await prefixeNumeros());
  await prisma.paiement.update({
    where: { id: p.id },
    data: {
      reference,
      statut: "en_cours",
      ...(detail === undefined ? {} : { detail }),
    },
  });

  if (compte) {
    const { devise } = await prisma.paiement.findUniqueOrThrow({ where: { id: p.id }, select: { devise: true } });
    const ouvert = await ouvrirChezStripe(
      { reference, montant: p.montant, devise, libelle: p.numeroFacture ? `Facture ${p.numeroFacture}` : "Règlement", chambreId, email: await courrielDuPayeur(detail) },
      compte,
      await baseRetour(),
      cheminRetour(reference),
    );
    await prisma.paiement.update({ where: { id: p.id }, data: { transaction: ouvert.session } });
    return { url: ouvert.url };
  }

  const ouverture = await ouvrirPaiement({
    montant: p.montant,
    reference,
    panier: p.numeroFacture ?? reference,
    mode,
    notifUrl: `${basePrestataire()}/api/paiements/vanillapay`,
    redirectUrl: await adresseRetour(cheminRetour(reference), p.portefeuille),
  });
  if ("raison" in ouverture) return ouverture;

  if (ouverture.id) {
    await prisma.paiement.update({
      where: { id: p.id },
      data: { transaction: ouverture.id },
    });
  }
  return {
    url: p.portefeuille
      ? lienDirectPortefeuille(ouverture.url, p.portefeuille)
      : ouverture.url,
  };
}

export async function ouvrirChezPaypal(
  p: { id: string; montant: number; numeroFacture: string | null },
  detail?: Prisma.InputJsonValue,
  cheminRetour: (reference: string) => string = (reference) =>
    `/membre/cotisations/retour?ref=${encodeURIComponent(reference)}`,
): Promise<{ url: string } | { raison: string }> {
  const cles = await clesPaypal();
  if (!cles) return { raison: "PayPal n’est pas encore raccordé : choisissez un autre moyen." };
  const { devise } = await prisma.paiement.findUniqueOrThrow({ where: { id: p.id }, select: { devise: true } });
  if (!devisePaypal(devise)) return { raison: "PayPal n’accepte pas l’Ariary : choisissez un autre moyen." };

  const reference = referenceReglement(await prefixeNumeros());
  await prisma.paiement.update({
    where: { id: p.id },
    data: { reference, statut: "en_cours", transaction: null, ...(detail === undefined ? {} : { detail }) },
  });
  const base = await baseRetour();
  const chemin = cheminRetour(reference);
  const chambre = await prisma.chambre.findFirst({ select: { nom: true } });
  try {
    const commande = await creerCommandePaypal(cles, {
      reference,
      montant: p.montant,
      devise,
      libelle: p.numeroFacture ? `Facture ${p.numeroFacture}` : "Règlement",
      marque: chambre?.nom ?? "Chambre",
      retour: `${base}/api/paiements/paypal/retour?${new URLSearchParams({ vers: chemin })}`,
      annulation: `${base}${chemin}`,
      email: await courrielDuPayeur(detail),
    });
    await prisma.paiement.update({ where: { id: p.id }, data: { transaction: commande.id } });
    return { url: commande.url };
  } catch (e) {
    console.error("[paypal] ouverture du paiement", e);
    return { raison: "PayPal n’a pas pu ouvrir le paiement pour le moment : réessayez, ou choisissez un autre moyen." };
  }
}

async function courrielDuPayeur(detail?: Prisma.InputJsonValue): Promise<string | null> {
  const d = detail && typeof detail === "object" && !Array.isArray(detail) ? (detail as Record<string, unknown>) : {};
  if (typeof d.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return d.email;
  try {
    const u = await utilisateurConnecte();
    if (!u) return null;
    return (await prisma.user.findUnique({ where: { id: u.id }, select: { email: true } }))?.email ?? null;
  } catch {
    return null;
  }
}
