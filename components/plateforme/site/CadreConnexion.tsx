import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MarqueSite } from "@/components/plateforme/site/MarqueSite";
import { adresseSitePlateforme } from "@/lib/adresse-chambre";

const TEINTES = ["rouge", "vert", "nuit"];
const LIEN = "text-inherit no-underline hover:text-ink hover:underline underline-offset-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marque-nuit";

/** Les sigles du fond : places, tailles et allures fixées une fois, pour que la page soit la même à chaque visite. */
const SIGLES = (() => {
  let graine = 17;
  const alea = () => (graine = (graine * 1664525 + 1013904223) % 4294967296) / 4294967296;
  return Array.from({ length: 14 }, (_, i) => {
    const taille = Math.round(26 + alea() * 34);
    const duree = Math.round((14 + alea() * 14) * 10) / 10;
    return {
      gauche: Math.round((alea() * 100 - 8) * 10) / 10,
      taille,
      duree,
      avance: Math.round(alea() * duree * 10) / 10,
      image: `url(/marque/fond/sigle-${TEINTES[i % 3]}.png)`,
      voile: (0.2 + alea() * 0.2).toFixed(2),
    };
  });
})();

/**
 * Les pages d'accès de la plateforme (connexion, création d'une Chambre) : le formulaire dans une carte,
 * sur un fond clair où le sigle du logo monte lentement en rouge, vert et bleu nuit.
 * `large` : une carte plus large, pour un formulaire à deux colonnes. `marque` : remplace le logo du haut ; `classe` : classe ajoutée au cadre.
 * Le fond ne coûte presque rien à l'affichage : le halo est peint une fois, et chaque sigle est une petite image
 * déjà colorée que le navigateur déplace sans rien redessiner.
 */
export function CadreConnexion({ large = false, classe = "", marque, sousCarte, children }: { large?: boolean; classe?: string; marque?: ReactNode; sousCarte?: ReactNode; children: ReactNode }) {
  const site = adresseSitePlateforme() ?? "/";
  return (
    <div className={`cadre-auth champs-nuit site-plateforme connexion-carte relative isolate min-h-dvh flex flex-col text-ink ${classe}`}>
      <div aria-hidden className="connexion-fond">
        {SIGLES.map((s, i) => (
          <span
            key={i}
            className={`connexion-sigle ${i % 2 ? "max-sm:hidden" : ""}`}
            style={
              {
                left: `${s.gauche}%`,
                width: s.taille,
                height: Math.round(s.taille * 0.707),
                backgroundImage: s.image,
                "--voile": s.voile,
                animationDuration: `${s.duree}s`,
                animationDelay: `-${s.avance}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      {/* Mêmes marges et même hauteur que la barre du site : le logo ne bouge pas en passant de l'un à l'autre */}
      <header className="relative z-[1]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          {marque ?? <MarqueSite />}
          <Link href={site} className={`max-sm:hidden inline-flex items-center gap-2 min-h-[44px] text-[13.5px] font-semibold text-muted ${LIEN}`}>
            <ArrowLeft size={16} aria-hidden />
            Retour au site
          </Link>
        </div>
      </header>

      <main className="relative z-[1] flex-1 flex flex-col items-center justify-center px-3.5 sm:px-5 py-6 sm:py-8">
        <div className={`connexion-feuille formulaire-anime w-full ${large ? "max-w-[700px]" : "max-w-[430px]"} rounded-[14px] sm:rounded-2xl bg-white px-5 pt-6 pb-[22px] sm:px-[34px] sm:pt-8 sm:pb-[30px]`}>{children}</div>
        {sousCarte ? <p className="connexion-autour m-0 mt-[18px] text-center text-[14px] text-muted">{sousCarte}</p> : null}
      </main>

      <footer className="connexion-autour relative z-[1] flex flex-wrap justify-center gap-x-3.5 gap-y-1 px-6 pt-3 pb-4 text-[12.5px] text-faint">
        <span>© {new Date().getFullYear()} L’Alliée Virtuelle</span>
        <Link href="/conditions" className={LIEN}>Conditions</Link>
        <Link href="/confidentialite" className={LIEN}>Confidentialité</Link>
        <Link href="/mentions-legales" className={LIEN}>Mentions légales</Link>
        <Link href="/contact" className={LIEN}>Contact</Link>
      </footer>
    </div>
  );
}
