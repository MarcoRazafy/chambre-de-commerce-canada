import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Globe, MapPin, User as UserIcon } from "lucide-react";
import { Agrandir } from "@/components/Agrandir";
import { CarrouselSection } from "@/components/CarrouselSection";
import { CarteService } from "@/components/CarteService";
import { PuceSecteur } from "@/components/domaine/Membres";
import { LogoMark, Visuel } from "@/components/domaine/Visuels";
import { CadreEvenementsPublics } from "@/components/public/CadreEvenementsPublics";
import { TexteLie } from "@/components/TexteLie";
import { Card, Pill } from "@/components/ui";
import { PROVISOIRE } from "@/lib/accueil";
import { membrePublic } from "@/lib/annuaire-public";
import { positionObjet } from "@/lib/cadrage";
import { viewportPagePublique } from "@/lib/couleur-navigateur";
import { stylePagePublique } from "@/lib/couleurs-evenement";
import { fmtDate } from "@/lib/format";
import { affichageSite } from "@/lib/liens";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string; id: string }> };

export async function generateViewport({ params }: Params) {
  return viewportPagePublique((await params).slug);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug, id } = await params;
  const p = await membrePublic(slug, id);
  if (!p) return { title: { absolute: "Membre" } };
  const m = p.membre;
  const description = (m.activite || m.desc).replace(/\s+/g, " ").trim().slice(0, 160);
  const image = m.cover || m.logo || m.photo;
  return {
    title: { absolute: `${m.nom} · ${p.profil.nom}` },
    description,
    openGraph: { type: "website", title: m.nom, description, siteName: p.profil.nom, ...(image ? { images: [{ url: image, alt: m.nom }] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title: m.nom, description },
  };
}

export default async function MembrePublicPage({ params }: Params) {
  const { slug, id } = await params;
  const p = await membrePublic(slug, id);
  if (!p) notFound();
  const m = p.membre;
  const annuaire = `/c/${p.slug}/annuaire`;

  return (
    <CadreEvenementsPublics
      slug={p.slug}
      profil={p.profil}
      cadreLogo={p.cadreLogo}
      tailleLogo={p.tailleLogo}
      nomLogo={p.nomLogo}
      style={stylePagePublique(null, p.couleurs)}
      accueil={{ href: annuaire, libelle: "nos membres" }}
    >
      <div className="max-w-[1000px] mx-auto px-5 sm:px-8 pt-8 pb-20">
        <Link href={annuaire} className="-ml-1 inline-flex min-h-11 items-center gap-2 px-1 text-[14.5px] font-semibold text-muted no-underline hover:text-ink">
          <ArrowLeft size={16} aria-hidden /> Tous les membres
        </Link>

        <Card className="mt-3 overflow-hidden p-0">
          <Agrandir src={m.cover} alt={`Couverture de ${m.nom}`} legende={m.nom}>
            <Visuel
              src={m.cover}
              position={positionObjet(m.cadrage)}
              alt=""
              seed={m.id}
              className="h-[190px] w-full sm:h-[280px]"
              sizes="(max-width: 1024px) 100vw, 1000px"
              icon={m.type === "physique" ? <UserIcon size={26} /> : <Building2 size={26} />}
            />
          </Agrandir>
          <div className="p-[22px] sm:p-7">
            <div className="flex gap-4">
              <div className="shrink-0">
                <LogoMark member={m} size={64} />
              </div>
              <div className="min-w-0">
                <h1 className="m-0 mb-2 text-[24px] leading-tight">{m.nom}</h1>
                <PuceSecteur secteur={m.secteur} grand />
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13.5px]">
                  {m.ville && m.ville !== PROVISOIRE.ville ? (
                    <span className="inline-flex items-center gap-1.5 text-muted"><MapPin size={14} className="shrink-0" aria-hidden /> {m.ville}</span>
                  ) : null}
                  {m.siteweb ? (
                    <a href={m.siteweb} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-accent no-underline hover:underline">
                      <Globe size={14} className="shrink-0" aria-hidden /> {affichageSite(m.siteweb)}
                    </a>
                  ) : null}
                </div>
                <div className="flex gap-1.5 flex-wrap pt-2.5">
                  {m.type === "physique" ? <Pill icon={<UserIcon size={10} />}>Indépendant</Pill> : null}
                  {m.adhesion ? <Pill>Membre depuis {fmtDate(m.adhesion, { year: "numeric" })}</Pill> : null}
                </div>
              </div>
            </div>

            {m.activite ? (
              <p className="mt-6 mb-0 font-semibold text-[15px]">
                <TexteLie texte={m.activite} />
              </p>
            ) : null}
            {m.desc ? (
              <p className="mt-2 mb-0 text-muted text-[14.5px] leading-relaxed max-w-[70ch] whitespace-pre-line">
                <TexteLie texte={m.desc} />
              </p>
            ) : null}

            {m.produits.length ? (
              <>
                <div className="flex items-center gap-2.5 mt-8 mb-3.5">
                  <div className="w-[3px] self-stretch min-h-[18px] bg-accent rounded-sm" />
                  <h2 className="text-[17px] font-semibold m-0">Produits &amp; services</h2>
                </div>
                <CarrouselSection libelle={`Produits et services de ${m.nom}`}>
                  {m.produits.map((prod, i) => (
                    <CarteService key={prod.id ?? i} produit={prod} seed={m.id + prod.label} />
                  ))}
                </CarrouselSection>
              </>
            ) : null}
          </div>
        </Card>
      </div>
    </CadreEvenementsPublics>
  );
}
