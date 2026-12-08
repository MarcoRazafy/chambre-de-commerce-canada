import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocumentFacture } from "@/components/plateforme/DocumentPlateforme";
import { factureGM } from "@/lib/gm";
import { identitePlateforme } from "@/lib/identite-plateforme";
import { completerProfil } from "@/lib/profil-chambre-defauts";

type Params = { params: Promise<{ id: string; numero: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return { title: `Facture ${decodeURIComponent((await params).numero)}` };
}

export default async function FactureChambreGM({ params, searchParams }: Params & { searchParams: Promise<{ pdf?: string }> }) {
  const [{ id, numero }, { pdf }] = await Promise.all([params, searchParams]);
  const chambreId = decodeURIComponent(id);
  const [d, plateforme] = await Promise.all([factureGM(chambreId, decodeURIComponent(numero)), identitePlateforme()]);
  if (!d) notFound();
  return (
    <DocumentFacture
      f={d.f}
      retour={{ href: `/gm/chambres/${encodeURIComponent(chambreId)}#factures`, libelle: "Fiche de la Chambre" }}
      pdf={!!pdf}
      plateforme={plateforme}
      chambre={completerProfil(d.profil)}
      logo={d.profil?.logo ?? null}
    />
  );
}
