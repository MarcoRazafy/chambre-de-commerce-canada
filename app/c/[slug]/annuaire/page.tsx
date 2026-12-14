import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Search, Users } from "lucide-react";
import { FiltresAuto } from "@/components/FiltresAuto";
import { MemberCard } from "@/components/domaine/Membres";
import { CadreEvenementsPublics } from "@/components/public/CadreEvenementsPublics";
import { PROVISOIRE } from "@/lib/accueil";
import { annuairePublic } from "@/lib/annuaire-public";
import { viewportPagePublique } from "@/lib/couleur-navigateur";
import { FEUILLE_SUR_FOND } from "@/components/public/FondPublic";
import { stylePagePublique } from "@/lib/couleurs-evenement";
import { SECTEURS, estSecteur } from "@/lib/secteurs";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }>; searchParams: Promise<{ q?: string; secteur?: string }> };

export async function generateViewport({ params }: Params) {
  return viewportPagePublique((await params).slug);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await annuairePublic((await params).slug);
  if (!p) return { title: { absolute: "Nos membres" } };
  return {
    title: { absolute: `Nos membres · ${p.profil.nom}` },
    description: `Les entreprises et les professionnels membres de ${p.profil.nom}.`,
  };
}

const CHAMP = "w-full border border-line bg-white text-ink rounded-[var(--radius-s)] px-3 py-[10px] text-[14px]";

export default async function AnnuairePublic({ params, searchParams }: Params) {
  const [p, { q = "", secteur = "" }] = await Promise.all([params.then((x) => annuairePublic(x.slug)), searchParams]);
  if (!p) notFound();

  const autresSecteurs = [...new Set(p.membres.map((m) => m.secteur))]
    .filter((s) => !estSecteur(s) && s !== PROVISOIRE.secteur)
    .sort((a, b) => a.localeCompare(b, "fr"));
  const cherche = q.trim().toLowerCase().slice(0, 100);
  const liste = p.membres
    .filter((m) => !cherche || `${m.nom} ${m.secteur} ${m.ville} ${m.activite}`.toLowerCase().includes(cherche))
    .filter((m) => !secteur || m.secteur === secteur);

  return (
    <CadreEvenementsPublics
      slug={p.slug}
      profil={p.profil}
      cadreLogo={p.cadreLogo}
      tailleLogo={p.tailleLogo}
      nomLogo={p.nomLogo}
      style={stylePagePublique(null, p.couleurs)}
      fond={p.fond}
      accueil={{ href: `/c/${p.slug}/annuaire`, libelle: "nos membres" }}
    >
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-12 sm:pt-16 pb-20 group-data-fond/page:pt-8 sm:group-data-fond/page:pt-12">
        <div className={FEUILLE_SUR_FOND}>
          <h1 className="m-0 text-[clamp(32px,4.4vw,48px)] leading-tight">Nos membres</h1>

          <FiltresAuto action={`/c/${p.slug}/annuaire`} className="mt-8 flex gap-3 flex-wrap">
            <div className="relative w-full sm:max-w-[360px] sm:flex-1 sm:min-w-[240px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none" aria-hidden />
              <input type="search" name="q" defaultValue={q} placeholder="Rechercher par nom, secteur ou ville…" aria-label="Rechercher un membre" className={`${CHAMP} pl-[34px]`} />
            </div>
            <select name="secteur" defaultValue={secteur} aria-label="Secteur" className={`${CHAMP} sm:w-auto sm:max-w-[300px] sm:flex-1 sm:min-w-[200px]`}>
              <option value="">Tous les secteurs</option>
              {[...SECTEURS, ...autresSecteurs].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </FiltresAuto>

          {liste.length ? (
            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {liste.map((m) => (
                <MemberCard key={m.id} member={m} href={`/c/${p.slug}/annuaire/${m.id}`} />
              ))}
            </div>
          ) : (
            <p className="mt-10 mb-0 flex items-center gap-2.5 text-[15px] text-muted">
              <Users size={18} aria-hidden /> {p.membres.length ? "Aucun membre ne correspond à cette recherche." : "Aucun membre pour le moment."}
            </p>
          )}
        </div>
      </section>
    </CadreEvenementsPublics>
  );
}
