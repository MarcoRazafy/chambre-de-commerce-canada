import type { Metadata } from "next";
import Link from "next/link";
import { Lock, Mail } from "lucide-react";
import { BoutonEnvoi } from "@/components/public/BoutonMarque";
import { Alerte } from "@/components/public/CadreAuth";
import { ConnexionGoogle } from "@/components/public/ConnexionGoogle";
import { ChampAuth, ChampMotDePasse, Saisie } from "@/components/public/ChampsAuth";
import { CadreConnexion } from "@/components/plateforme/site/CadreConnexion";
import { connexionPlateforme } from "@/lib/actions/plateforme";
import { lienGoogle } from "@/lib/google";

export const metadata: Metadata = { title: { absolute: "Connexion · L’Alliée Virtuelle" }, description: "Connectez-vous à l’espace de votre Chambre de commerce sur L’Alliée Virtuelle." };

export default async function ConnexionPlateforme({ searchParams }: { searchParams: Promise<{ erreur?: string; email?: string }> }) {
  const { erreur, email } = await searchParams;
  const google = lienGoogle();
  return (
    <CadreConnexion
      sousCarte={
        <>
          Pas encore de Chambre ?{" "}
          <Link href="/creer-une-chambre" className="text-marque-vert font-semibold no-underline hover:underline whitespace-nowrap">Créer ma Chambre</Link>
        </>
      }
    >
      <h1 className="titre m-0 mb-2">Se connecter</h1>
      <p className="text-[15px] leading-6 text-muted m-0 mb-[26px]">Vous arrivez dans l’espace de votre Chambre.</p>
      {erreur ? <Alerte>{erreur}</Alerte> : null}
      <form action={connexionPlateforme} className="flex flex-col gap-5">
        <ChampAuth label="Adresse e-mail" icone={<Mail size={16} />}>
          <Saisie avecIcone type="email" name="email" required autoComplete="email" autoFocus defaultValue={email ?? ""} />
        </ChampAuth>
        <ChampMotDePasse label="Mot de passe" icone={<Lock size={16} />} name="motDePasse" required autoComplete="current-password" />
        <p className="m-0 -mt-2 text-right text-[14px]">
          <Link href="/mot-de-passe-oublie" className="text-marque-vert font-medium no-underline hover:underline">Mot de passe oublié ?</Link>
        </p>
        <BoutonEnvoi enCours="Connexion…">Se connecter</BoutonEnvoi>
      </form>
      {google ? <ConnexionGoogle href={google} /> : null}
    </CadreConnexion>
  );
}
