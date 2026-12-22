import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { MarqueGM } from "@/components/gm/MarqueGM";
import { Alerte } from "@/components/public/CadreAuth";
import { BoutonEnvoi } from "@/components/public/BoutonMarque";
import { ChampAuth, ChampMotDePasse, Saisie } from "@/components/public/ChampsAuth";
import { CadreConnexion } from "@/components/plateforme/site/CadreConnexion";
import { connexionGM } from "@/lib/actions/gm";
import { compteGM } from "@/lib/gm";

export const metadata: Metadata = { title: "Connexion · Administrateur" };

export default async function ConnexionGM({ searchParams }: { searchParams: Promise<{ erreur?: string; email?: string; suite?: string }> }) {
  const { erreur, email, suite } = await searchParams;
  if (await compteGM()) redirect("/gm");

  return (
    <CadreConnexion classe="espace-admin" marque={<MarqueGM />}>
      <h1 className="titre m-0 mb-2">Se connecter</h1>
      <p className="text-[15px] leading-6 text-muted m-0 mb-[26px]">Espace administrateur.</p>

      {erreur ? <Alerte>{erreur}</Alerte> : null}

      <form action={connexionGM} className="flex flex-col gap-5">
        {suite?.startsWith("/gm/") ? <input type="hidden" name="suite" value={suite} /> : null}
        <ChampAuth label="Adresse courriel" icone={<Mail size={16} />}>
          <Saisie avecIcone type="email" name="email" required autoComplete="email" autoFocus defaultValue={email ?? ""} />
        </ChampAuth>
        <ChampMotDePasse label="Mot de passe" icone={<Lock size={16} />} name="motDePasse" required autoComplete="current-password" />
        <p className="m-0 -mt-2 text-right text-[14px]">
          <Link href="/gm/mot-de-passe-oublie" className="text-marque-vert font-medium no-underline hover:underline">Mot de passe oublié ?</Link>
        </p>
        <BoutonEnvoi enCours="Connexion…">Se connecter</BoutonEnvoi>
      </form>
    </CadreConnexion>
  );
}
