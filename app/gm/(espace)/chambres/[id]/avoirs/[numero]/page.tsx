import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocumentAvoir } from "@/components/plateforme/DocumentPlateforme";
import { avoirGM } from "@/lib/gm";
import { identitePlateforme } from "@/lib/identite-plateforme";
import { completerProfil } from "@/lib/profil-chambre-defauts";

type Params = { params: Promise<{ id: string; numero: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return { title: `Avoir ${decodeURIComponent((await params).numero)}` };
}

export default async function AvoirChambreGM({ params, searchParams }: Params & { searchParams: Promise<{ pdf?: string }> }) {
  const [{ id, numero }, { pdf }] = await Promise.all([params, searchParams]);
  const chambreId = decodeURIComponent(id);
  const [d, plateforme] = await Promise.all([avoirGM(chambreId, decodeURIComponent(numero)), identitePlateforme()]);
  if (!d) notFound();
  return (
    <DocumentAvoir
      a={d.a}
      f={d.a.facture}
      retour={{ href: `/gm/chambres/${encodeURIComponent(chambreId)}#factures`, libelle: "Fiche de la Chambre" }}
      pdf={!!pdf}
      plateforme={plateforme}
      chambre={completerProfil(d.profil)}
      logo={d.profil?.logo ?? null}
    />
  );
}
