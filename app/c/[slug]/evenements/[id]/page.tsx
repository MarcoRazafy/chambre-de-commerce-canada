import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, MapPin, Ticket } from "lucide-react";
import { CadreEvenementsPublics, CarteEvenementPublic } from "@/components/public/CadreEvenementsPublics";
import { CarrouselCartes } from "@/components/public/CarrouselCartes";
import { Agrandir } from "@/components/Agrandir";
import { dateLongue, deroulePublic, evenementPublic, ouvertureInscription, pagePublique, partagePourEvenement } from "@/lib/evenements-publics";
import { LignePartage } from "@/components/evenements/PartageEvenement";
import { dateCourte } from "@/lib/partage-evenement";
import { InscriptionPublique } from "@/components/public/InscriptionPublique";
import { FournisseurMarque } from "@/components/MarqueChambre";
import { FEUILLE_SUR_FOND, TITRE_SUR_FOND } from "@/components/public/FondPublic";
import { stylePagePublique } from "@/lib/couleurs-evenement";
import { viewportPagePublique } from "@/lib/couleur-navigateur";
import { prixBillet } from "@/lib/billets-evenement";
import { TexteEnrichi } from "@/components/TexteEnrichi";
import { ProgrammeEtapes } from "@/components/ProgrammeEtapes";
import { ListeIntervenants } from "@/components/Intervenants";
import { enTexte } from "@/lib/texte-enrichi";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string; id: string }> };

export async function generateViewport({ params }: Params) {
  return viewportPagePublique((await params).slug);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug, id } = await params;
  const p = await pagePublique(slug);
  const e = p ? await evenementPublic(p.chambreId, id) : null;
  if (!e || !p) return { title: { absolute: "Événement" } };
  const partage = await partagePourEvenement(p.chambreId, id);
  const titre = `${e.titre} · ${dateCourte(e.date.toISOString())}`;
  const description = partage?.description ?? enTexte(e.desc).replace(/\s+/g, " ").trim().slice(0, 160);
  const image = e.photo || p.profil.couverture || p.profil.logo;
  const base = partage ? new URL(partage.url).origin : undefined;
  return {
    title: { absolute: `${titre} · ${p.profil.nom}` },
    description,
    ...(base ? { metadataBase: new URL(base) } : {}),
    openGraph: { type: "website", title: titre, description, siteName: p.profil.nom, ...(partage ? { url: partage.url } : {}), ...(image ? { images: [{ url: image, alt: e.titre }] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title: titre, description },
  };
}

export default async function EvenementPublicPage({ params }: Params) {
  const { slug, id } = await params;
  const p = await pagePublique(slug);
  if (!p) notFound();
  const e = await evenementPublic(p.chambreId, id);
  if (!e) notFound();
  const [ouverture, partage, deroule] = await Promise.all([ouvertureInscription(p.chambreId, e.id), partagePourEvenement(p.chambreId, e.id), deroulePublic(p.chambreId, e.id)]);
  const autres = p.aVenir.filter((x) => x.id !== e.id);
  const horaire = e.debut ? `${e.debut}${e.fin ? ` – ${e.fin}` : ""}` : null;
  const inscriptionOuverte = !ouverture.termine && ouverture.restantes > 0 && ouverture.billets.some((b) => b.restantes !== 0);
  const style = stylePagePublique(null, p.couleurs);

  return (
    <CadreEvenementsPublics slug={p.slug} profil={p.profil} cadreLogo={p.cadreLogo} tailleLogo={p.tailleLogo} nomLogo={p.nomLogo} style={style} fond={p.fond}>
      <div className="max-w-[1100px] mx-auto px-5 sm:px-8 pt-8 pb-20 group-data-fond/page:max-w-[1200px] sm:group-data-fond/page:pt-12">
        <div className={`grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px] items-start ${FEUILLE_SUR_FOND}`}>
          <article className="min-w-0">
            <Link href={`/c/${p.slug}/evenements`} className="inline-flex items-center gap-1.5 text-[13.5px] text-muted no-underline hover:text-ink">
              <ArrowLeft size={14} aria-hidden /> Tous les événements
            </Link>
            <p className="m-0 mt-6 text-[12.5px] font-bold uppercase tracking-[0.12em] text-marque-vert">
              {e.format} <span className="font-normal normal-case tracking-normal text-muted">· {dateLongue(e.date)}</span>
            </p>
            <h1 className="m-0 mt-3 text-[clamp(30px,4vw,44px)] leading-[1.15]">{e.titre}</h1>
            {e.pourQui ? <p className="m-0 mt-4 text-[16px] leading-relaxed text-muted">{e.pourQui}</p> : null}
            {e.photo ? (
              <Agrandir src={e.photo} alt={e.titre} legende={e.titre} className="mt-8">
                <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-surface-2">
                  <Image src={e.photo} alt="" fill sizes="(max-width: 1024px) 100vw, 740px" className="object-cover" priority />
                </div>
              </Agrandir>
            ) : null}
            <TexteEnrichi texte={e.desc} className="mt-8 text-[15.5px] leading-[1.75] text-ink" />
            {deroule.programme.length ? (
              <section className="mt-10">
                <h2 className="m-0 mb-4 text-[22px]">Programme</h2>
                <ProgrammeEtapes etapes={deroule.programme} pastille="bg-accent" />
              </section>
            ) : null}
            {deroule.intervenants.length ? (
              <section className="mt-10">
                <h2 className="m-0 mb-4 text-[22px]">{deroule.intervenants.length > 1 ? "Intervenants" : "Intervenant"}</h2>
                <ListeIntervenants intervenants={deroule.intervenants} sobre />
              </section>
            ) : null}
          </article>

          <aside className="flex flex-col gap-6 lg:sticky lg:top-[100px]">
            <div className="rounded-2xl border border-line p-6 flex flex-col gap-3 text-[14.5px]">
              <p className="m-0 flex items-start gap-2.5"><CalendarDays size={17} className="shrink-0 mt-0.5 text-muted" aria-hidden /> {dateLongue(e.date)}</p>
              {horaire ? <p className="m-0 flex items-start gap-2.5"><Clock size={17} className="shrink-0 mt-0.5 text-muted" aria-hidden /> {horaire}</p> : null}
              {e.lieu ? <p className="m-0 flex items-start gap-2.5"><MapPin size={17} className="shrink-0 mt-0.5 text-muted" aria-hidden /> {e.lieu}</p> : null}
              {/* Inscription ouverte et plusieurs billets : le choix du billet s'affiche avec « S'inscrire » */}
              {ouverture.billets.length > 1 && inscriptionOuverte ? null : ouverture.billets.length > 1 ? (
                <div className="flex items-start gap-2.5">
                  <Ticket size={17} className="shrink-0 mt-0.5 text-muted" aria-hidden />
                  <ul className="m-0 p-0 flex-1 list-none flex flex-col gap-1">
                    {ouverture.billets.map((b) => (
                      <li key={b.id} className="flex justify-between gap-3">
                        <span>{b.nom}</span>
                        <span className={`tabular-nums ${b.restantes === 0 ? "text-muted" : ""}`}>{b.restantes === 0 ? "Complet" : prixBillet(b.prix)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="m-0 flex items-start gap-2.5"><Ticket size={17} className="shrink-0 mt-0.5 text-muted" aria-hidden /> {prixBillet(ouverture.billets[0]?.prix ?? e.prixPublic)}</p>
              )}
              {ouverture.termine ? (
                <p className="m-0 mt-2 rounded-[var(--radius-s)] bg-surface-2 px-3.5 py-3 text-center text-[13.5px] font-semibold text-muted">Événement terminé</p>
              ) : inscriptionOuverte ? (
                <div className="mt-2">
                  {/* Bandeau de la fenêtre d’inscription : couleur et logo de l’en-tête de la page */}
                  <FournisseurMarque marque={{ logo: p.profil.logo, nom: p.profil.nom, fond: style.fondHaut, clair: !style.hautSombre }}>
                    <InscriptionPublique
                      chambre={p.slug}
                      event={{ id: e.id, titre: e.titre, lieu: e.lieu, restantes: ouverture.restantes, afficherPlaces: ouverture.afficherPlaces, enLigne: ouverture.enLigne, billets: ouverture.billets }}
                    />
                  </FournisseurMarque>
                </div>
              ) : (
                <p className="m-0 mt-2 rounded-[var(--radius-s)] bg-surface-2 px-3.5 py-3 text-center text-[13.5px] font-semibold text-muted">Événement complet</p>
              )}
              {ouverture.termine ? null : (
                <Link href={`/auth?suite=${encodeURIComponent(`/membre/evenements/${e.id}`)}`} className="btn-contour w-full no-underline text-ink">Je suis membre : m’inscrire</Link>
              )}
              <Link href={`/auth/inscription?chambre=${p.slug}`} className="self-center text-[13px] font-semibold text-muted no-underline hover:text-accent">Devenir membre</Link>
              {partage ? (
                <div className="mt-2 pt-4 border-t border-line">
                  <LignePartage titre={partage.titre} message={partage.message} court={partage.court} url={partage.url} />
                </div>
              ) : null}
            </div>
          </aside>
        </div>
        {autres.length ? (
          <section className="mt-16">
            <h2 className={`m-0 mb-8 text-[clamp(24px,3vw,32px)] ${TITRE_SUR_FOND}`}>Les autres rendez-vous</h2>
            <CarrouselCartes debord="" libelle="Autres rendez-vous" surFondClair>
              {autres.map((x) => (
                <div key={x.id} className="flex w-[290px] sm:w-[360px] shrink-0 snap-start [&>a]:w-full">
                  <CarteEvenementPublic slug={p.slug} e={x} />
                </div>
              ))}
            </CarrouselCartes>
          </section>
        ) : null}
      </div>
    </CadreEvenementsPublics>
  );
}
