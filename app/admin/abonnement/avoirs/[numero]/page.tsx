import { notFound } from "next/navigation";
import { DocumentAvoir } from "@/components/plateforme/DocumentPlateforme";
import { getAvoirPlateforme } from "@/lib/factures-plateforme";
import { identitePlateforme } from "@/lib/identite-plateforme";
import { getProfilChambreBrut } from "@/lib/profil-chambre";
import { completerProfil } from "@/lib/profil-chambre-defauts";

export default async function AvoirAbonnement({
  params,
  searchParams,
}: {
  params: Promise<{ numero: string }>;
  searchParams: Promise<{ pdf?: string }>;
}) {
  const [{ numero }, { pdf }] = await Promise.all([params, searchParams]);
  const [a, plateforme, brut] = await Promise.all([getAvoirPlateforme(decodeURIComponent(numero)), identitePlateforme(), getProfilChambreBrut()]);
  if (!a) notFound();
  return (
    <DocumentAvoir
      a={a}
      f={a.facture}
      retour={{ href: "/admin/abonnement?onglet=factures#onglets", libelle: "Factures" }}
      pdf={!!pdf}
      plateforme={plateforme}
      chambre={completerProfil(brut)}
      logo={brut?.logo ?? null}
    />
  );
}
