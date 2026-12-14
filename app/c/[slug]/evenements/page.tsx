import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { CadreEvenementsPublics, CarteEvenementPublic } from "@/components/public/CadreEvenementsPublics";
import { pagePublique } from "@/lib/evenements-publics";
import { FEUILLE_SUR_FOND } from "@/components/public/FondPublic";
import { stylePagePublique } from "@/lib/couleurs-evenement";
import { viewportPagePublique } from "@/lib/couleur-navigateur";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function generateViewport({ params }: Params) {
  return viewportPagePublique((await params).slug);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await pagePublique((await params).slug);
  if (!p) return { title: { absolute: "Nos événements" } };
  const titre = `Nos événements · ${p.profil.nom}`;
  const description = `Les prochains événements de ${p.profil.nom} : rencontres, ateliers et rendez-vous d’affaires, ouverts à l’inscription.`;
  return { title: { absolute: titre }, description };
}

export default async function EvenementsPublics({ params }: Params) {
  const p = await pagePublique((await params).slug);
  if (!p) notFound();
  return (
    <CadreEvenementsPublics slug={p.slug} profil={p.profil} cadreLogo={p.cadreLogo} tailleLogo={p.tailleLogo} nomLogo={p.nomLogo} style={stylePagePublique(null, p.couleurs)} fond={p.fond}>
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-12 sm:pt-16 pb-20 group-data-fond/page:pt-8 sm:group-data-fond/page:pt-12">
        <div className={FEUILLE_SUR_FOND}>
          <section>
            <h1 className="m-0 text-[clamp(32px,4.4vw,48px)] leading-tight">Nos événements</h1>
            {p.aVenir.length ? (
              <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {p.aVenir.map((e) => <CarteEvenementPublic key={e.id} slug={p.slug} e={e} />)}
              </div>
            ) : (
              <p className="mt-10 mb-0 flex items-center gap-2.5 text-[15px] text-muted"><CalendarDays size={18} aria-hidden /> Aucun événement à venir pour le moment.</p>
            )}
          </section>
          {p.passes.length ? (
            <section className="mt-16">
              <h2 className="m-0 text-[clamp(24px,3vw,32px)]">Événements passés</h2>
              <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {p.passes.map((e) => <CarteEvenementPublic key={e.id} slug={p.slug} e={e} />)}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </CadreEvenementsPublics>
  );
}
