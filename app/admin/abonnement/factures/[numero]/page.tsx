import { notFound } from "next/navigation";
import { DocumentFacture } from "@/components/plateforme/DocumentPlateforme";
import { getFacturePlateforme } from "@/lib/factures-plateforme";
import { identitePlateforme } from "@/lib/identite-plateforme";
import { getProfilChambreBrut } from "@/lib/profil-chambre";
import { completerProfil } from "@/lib/profil-chambre-defauts";

export default async function FactureAbonnement({
  params,
  searchParams,
}: {
  params: Promise<{ numero: string }>;
  searchParams: Promise<{ pdf?: string }>;
}) {
  const [{ numero }, { pdf }] = await Promise.all([params, searchParams]);
  const [f, plateforme, brut] = await Promise.all([getFacturePlateforme(decodeURIComponent(numero)), identitePlateforme(), getProfilChambreBrut()]);
  if (!f) notFound();
  return (
    <DocumentFacture
      f={f}
      retour={{ href: "/admin/abonnement?onglet=factures#onglets", libelle: "Factures" }}
      pdf={!!pdf}
      plateforme={plateforme}
      chambre={completerProfil(brut)}
      logo={brut?.logo ?? null}
    />
  );
}
