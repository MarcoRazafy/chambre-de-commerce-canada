import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { CalendarDays } from "lucide-react";
import type { EvenementPublic } from "@/lib/evenements-publics";
import { dateLongue } from "@/lib/evenements-publics";
import { enTexte } from "@/lib/texte-enrichi";
import type { ProfilChambre } from "@/lib/profil-chambre-defauts";
import type { StylePage } from "@/lib/couleurs-evenement";
import { EntetePublique, MarqueChambre, PiedChambre } from "@/components/public/CadrePublic";
import { cadreFond, FondPublic } from "@/components/public/FondPublic";
import type { CadreLogo } from "@/lib/cadre-logo";

export function CadreEvenementsPublics({ slug, profil, cadreLogo, tailleLogo = 44, nomLogo = true, style, fond, accueil, children }: { slug: string; profil: ProfilChambre; cadreLogo: CadreLogo | null; tailleLogo?: number; nomLogo?: boolean; style: StylePage; fond?: string | null; accueil?: { href: string; libelle: string }; children: ReactNode }) {
  const retour = accueil ?? { href: `/c/${slug}/evenements`, libelle: "nos événements" };
  const cadre = cadreFond(fond);
  return (
    <div {...cadre} className={`site-plateforme min-h-dvh flex flex-col bg-white text-ink ${cadre.className}`} style={style.vars as CSSProperties}>
      <FondPublic src={fond} />
      <EntetePublique
        style={style}
        marque={<MarqueChambre href={retour.href} libelle={retour.libelle} profil={profil} cadreLogo={cadreLogo} tailleLogo={tailleLogo} nomLogo={nomLogo} style={style} />}
        bouton={{ href: `/auth/inscription?chambre=${slug}`, libelle: "Devenir membre" }}
      />

      <main className="flex-1">{children}</main>

      <PiedChambre profil={profil} cadreLogo={cadreLogo} style={style} />
    </div>
  );
}

export function CarteEvenementPublic({ slug, e }: { slug: string; e: EvenementPublic }) {
  return (
    <Link href={`/c/${slug}/evenements/${e.id}`} className="group no-underline flex flex-col rounded-2xl border border-line bg-white overflow-hidden transition-shadow hover:shadow-[0_18px_40px_-20px_rgba(15,29,44,0.35)]">
      <div className="relative aspect-[16/9] bg-surface-2 overflow-hidden">
        {e.photo ? (
          <Image src={e.photo} alt="" fill sizes="(max-width: 768px) 100vw, 400px" className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-faint"><CalendarDays size={32} aria-hidden /></span>
        )}
        <span className="absolute left-4 bottom-4 rounded-full bg-white px-4 py-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-ink shadow-sm">{e.format}</span>
      </div>
      <div className="p-6 flex-1 flex flex-col">
        <p className="m-0 text-[12.5px] font-semibold uppercase tracking-[0.1em] text-muted">
          {dateLongue(e.date)}{e.lieu ? ` · ${e.lieu}` : ""}
        </p>
        <h3 className="m-0 mt-3 text-[21px] leading-snug text-ink group-hover:text-accent transition-colors">{e.titre}</h3>
        {e.desc ? <p className="m-0 mt-3 text-[14.5px] leading-relaxed text-muted line-clamp-3">{enTexte(e.desc)}</p> : null}
      </div>
    </Link>
  );
}
