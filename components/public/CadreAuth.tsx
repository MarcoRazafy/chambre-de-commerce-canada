import type { ReactNode } from "react";
import { EntetePublique, MarqueChambre, PiedChambre, PiedPlateforme } from "@/components/public/CadrePublic";
import { cadreFond, FEUILLE_SUR_FOND, FondPublic } from "@/components/public/FondPublic";
import { MarqueSite } from "@/components/plateforme/site/MarqueSite";
import { adresseSitePlateforme } from "@/lib/adresse-chambre";
import type { CadreChambre } from "@/lib/cadre-public";
import { stylePagePublique, VARS_ORIGINE } from "@/lib/couleurs-evenement";

/**
 * Pages de connexion, d'inscription et de mot de passe, sur le modèle des pages publiques :
 * barre du haut (logo, nom, un bouton), le formulaire seul au centre, pied de page.
 * Avec une Chambre : son logo, ses couleurs et son fond « Pages publiques » (le formulaire passe alors dans une carte) ; sans : L’Alliée Virtuelle.
 */
export function CadreAuth({
  large = false,
  classe = "",
  chambre,
  marque,
  bouton,
  pied,
  children,
}: {
  large?: boolean;
  classe?: string;
  chambre?: CadreChambre | null;
  /** Sans Chambre : la marque de la barre du haut, en blanc (L’Alliée Virtuelle par défaut) */
  marque?: ReactNode;
  /** Bouton de la barre du haut ; sans Chambre, « Retour au site » si rien n’est donné */
  bouton?: { href: string; libelle: string } | null;
  /** Remplace le pied de page (le site de la plateforme garde le sien) */
  pied?: ReactNode;
  children: ReactNode;
}) {
  const style = stylePagePublique(null, chambre?.couleurs ?? null);
  const site = adresseSitePlateforme() ?? "";
  const fond = chambre?.fond;
  const cadre = cadreFond(fond, style, chambre && !Object.keys(style.vars).length ? VARS_ORIGINE : style.vars);
  const haut = bouton !== undefined ? bouton : chambre ? null : { href: site || "/", libelle: "Retour au site" };

  return (
    <div {...cadre} className={`cadre-auth ${chambre ? "" : "champs-nuit"} min-h-dvh flex flex-col bg-white text-ink ${cadre.className} ${classe}`}>
      <FondPublic src={fond} filtre={style.filtre} />
      <EntetePublique
        style={style}
        bouton={haut}
        marque={
          chambre ? (
            <MarqueChambre href="/auth" libelle="connexion" profil={chambre.profil} cadreLogo={chambre.cadreLogo} tailleLogo={chambre.tailleLogo} nomLogo={chambre.nomLogo} style={style} />
          ) : (
            (marque ?? <MarqueSite clair />)
          )
        }
      />
      <main className="flex-1 px-5 sm:px-8 py-12 sm:py-16">
        <div className={`apparition w-full mx-auto ${FEUILLE_SUR_FOND} ${large ? "max-w-[640px] group-data-fond/page:max-w-[712px]" : "max-w-[460px] group-data-fond/page:max-w-[532px]"}`}>{children}</div>
      </main>
      {pied ?? (chambre ? <PiedChambre profil={chambre.profil} cadreLogo={chambre.cadreLogo} style={style} /> : <PiedPlateforme style={style} aPropos={`${site}/a-propos`} />)}
    </div>
  );
}

export function Alerte({ children }: { children: React.ReactNode }) {
  return (
    <div className="apparition">
      <p
        role="alert"
        className="anim-secousse m-0 mb-5 rounded-lg border border-accent/30 bg-accent-soft px-4 py-3 text-[13.5px] text-accent-strong"
        style={{ animationDelay: "0.35s" }}
      >
        {children}
      </p>
    </div>
  );
}

export function Confirmation({ children }: { children: React.ReactNode }) {
  return (
    <div className="apparition">
      <p
        role="status"
        className="m-0 mb-5 rounded-lg border border-marque-vert/30 bg-marque-vert/10 px-4 py-3 text-[13.5px] text-marque-vert"
      >
        {children}
      </p>
    </div>
  );
}

export {
  ChampAuth,
  ChampMotDePasse,
  Saisie,
} from "@/components/public/ChampsAuth";
export { CHAMP_AUTH } from "@/components/public/style-champs";
