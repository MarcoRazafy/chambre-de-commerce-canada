import Link from "next/link";
import type { ReactNode } from "react";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { LogoOfficiel } from "@/components/public/Marque";
import { LogoRogne } from "@/components/LogoRogne";
import type { CadreLogo } from "@/lib/cadre-logo";
import type { StylePage } from "@/lib/couleurs-evenement";
import type { ProfilChambre } from "@/lib/profil-chambre-defauts";
import { BLANC, texteLisible } from "@/lib/couleurs";

/** Barre du haut des pages publiques (événements, membres, connexion et inscription) : la marque à gauche, un bouton à droite ; site-plateforme : le même bouton partout, même sur la connexion du GM */
export function EntetePublique({ style, marque, bouton }: { style: StylePage; marque: ReactNode; bouton?: { href: string; libelle: string } | null }) {
  return (
    <header className="site-plateforme sticky top-0 z-20 shadow-[0_1px_0_rgba(15,29,44,0.08)]" style={{ background: style.fondHaut }}>
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 min-h-[76px] py-2.5 flex items-center justify-between gap-4">
        {marque}
        {bouton ? (
          <Link href={bouton.href} className={`btn-action btn-action-sm no-underline shrink-0 ${style.boutonClair ? "bg-white! bg-none! text-ink!" : ""}`}>
            {bouton.libelle}
          </Link>
        ) : null}
      </div>
    </header>
  );
}

/** Logo de la Chambre, et son nom à côté si la Chambre le veut */
export function MarqueChambre({ href, libelle, profil, cadreLogo, tailleLogo = 44, nomLogo = true, style }: { href: string; libelle: string; profil: ProfilChambre; cadreLogo: CadreLogo | null; tailleLogo?: number; nomLogo?: boolean; style: StylePage }) {
  return (
    <Link href={href} className="flex items-center gap-3 min-w-0 no-underline" aria-label={`${profil.nom}, ${libelle}`}>
      <LogoRogne src={profil.logo} alt={profil.nom} cadre={cadreLogo} hauteur={`${tailleLogo}px`} aspectMax={5.5} priority />
      {nomLogo && profil.nom ? <span className={`min-w-0 line-clamp-2 text-[13.5px] leading-tight sm:text-[18px] font-bold ${style.hautSombre ? "text-white" : "text-ink"}`}>{profil.nom}</span> : null}
    </Link>
  );
}

const tons = (style: StylePage) =>
  style.piedSombre
    ? { titre: "text-white", texte: "text-white/80", lien: "text-white/80 hover:text-white", discret: "text-white/65" }
    : { titre: "text-ink", texte: "text-muted", lien: "text-muted hover:text-ink", discret: "text-faint" };

/** Pied de page d'une Chambre : son logo et ses coordonnées, au centre */
export function PiedChambre({ profil, cadreLogo, style }: { profil: ProfilChambre; cadreLogo: CadreLogo | null; style: StylePage }) {
  const pied = tons(style);
  const site = profil.site ? (profil.site.startsWith("http") ? profil.site : `https://${profil.site}`) : null;
  // Le logo est fait pour son fond (blanc par défaut) : sur un pied de page de l’autre ton, il garde ce fond autour de lui
  const fondLogo = profil.logoFond ?? BLANC;
  const pastille = style.piedSombre !== (texteLisible(fondLogo) === BLANC);
  return (
    <footer className="site-plateforme" style={{ background: style.fondPied }}>
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 flex flex-col items-center text-center">
        {pastille ? (
          <span className="rounded-xl px-4 py-2.5 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.45)]" style={{ backgroundColor: fondLogo }}>
            <LogoRogne src={profil.logo} alt="" cadre={cadreLogo} hauteur="48px" aspectMax={5.5} />
          </span>
        ) : (
          <LogoRogne src={profil.logo} alt="" cadre={cadreLogo} hauteur="56px" aspectMax={5.5} />
        )}
        <p className={`m-0 mt-4 text-[17px] font-bold ${pied.titre}`}>{profil.nom}</p>
        <ul className={`m-0 mt-3 p-0 list-none flex flex-col items-center gap-1.5 text-[14px] ${pied.texte}`}>
          {profil.adresse ? <li className="text-balance"><MapPin size={15} className="inline-block align-[-2px] mr-2" aria-hidden />{profil.adresse}</li> : null}
          {profil.telephone ? <li className="flex items-center gap-2"><Phone size={15} className="shrink-0" aria-hidden /> <a href={`tel:${profil.telephone.replace(/\s/g, "")}`} className={`no-underline ${pied.lien}`}>{profil.telephone}</a></li> : null}
          {profil.email ? <li className="flex items-center gap-2"><Mail size={15} className="shrink-0" aria-hidden /> <a href={`mailto:${profil.email}`} className={`no-underline break-all ${pied.lien}`}>{profil.email}</a></li> : null}
          {site ? <li className="flex items-center gap-2"><Globe size={15} className="shrink-0" aria-hidden /> <a href={site} target="_blank" rel="noopener noreferrer" className={`no-underline break-all ${pied.lien}`}>{profil.site.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a></li> : null}
        </ul>
      </div>
    </footer>
  );
}

/** Pied de page sans Chambre (site de la plateforme, espace équipe, administrateur) */
export function PiedPlateforme({ style, aPropos }: { style: StylePage; aPropos: string }) {
  const pied = tons(style);
  return (
    <footer className="site-plateforme" style={{ background: style.fondPied }}>
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <LogoOfficiel version={style.piedSombre ? "blanc" : "couleur"} className="text-[18px]" />
        <p className={`m-0 text-[12.5px] ${pied.discret}`}>
          © {new Date().getFullYear()} L’Alliée Virtuelle <span aria-hidden>·</span>{" "}
          <a href={aPropos} className={`no-underline hover:underline ${pied.lien}`}>À propos</a>
        </p>
      </div>
    </footer>
  );
}
