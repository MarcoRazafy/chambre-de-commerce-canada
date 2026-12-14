import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Globe, MapPin, User as UserIcon } from "lucide-react";
import { Panneau } from "@/components/admin/ui";
import { Agrandir } from "@/components/Agrandir";
import { CarrouselSection } from "@/components/CarrouselSection";
import { CarteService } from "@/components/CarteService";
import { PuceSecteur } from "@/components/domaine/Membres";
import { LogoMark, Visuel } from "@/components/domaine/Visuels";
import { CadreEvenementsPublics } from "@/components/public/CadreEvenementsPublics";
import { LIEN_SUR_FOND } from "@/components/public/FondPublic";
import { TexteLie } from "@/components/TexteLie";
import { Card, Pill } from "@/components/ui";
import { membrePublic } from "@/lib/annuaire-public";
import { positionObjet } from "@/lib/cadrage";
import { viewportPagePublique } from "@/lib/couleur-navigateur";
import { stylePagePublique } from "@/lib/couleurs-evenement";
import { fmtDate } from "@/lib/format";
import { affichageSite } from "@/lib/liens";

export const dynamic = "force-dynamic";

/** Les cartes du site se soulèvent au survol ; pas celles de la fiche, comme dans le back-office */
const FIXE = "transform-none! shadow-[var(--shadow)]!";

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
  const lieu = [m.ville, m.pays].filter(Boolean).join(" · ");

  return (
    <CadreEvenementsPublics
      slug={p.slug}
      profil={p.profil}
      cadreLogo={p.cadreLogo}
      tailleLogo={p.tailleLogo}
      nomLogo={p.nomLogo}
      style={stylePagePublique(null, p.couleurs)}
      fond={p.fond}
      accueil={{ href: annuaire, libelle: "nos membres" }}
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-8 pb-20">
        <Link href={annuaire} className={`-ml-1 inline-flex min-h-11 items-center gap-2 px-1 text-[14.5px] font-semibold text-muted no-underline hover:text-ink ${LIEN_SUR_FOND}`}>
          <ArrowLeft size={16} aria-hidden /> Tous les membres
        </Link>

        <Card className="mt-3 mb-4 overflow-hidden p-0">
          <Agrandir src={m.cover} alt={`Couverture de ${m.nom}`} legende={m.nom}>
            <Visuel
              src={m.cover}
              position={positionObjet(m.cadrage)}
              alt=""
              seed={m.id}
              className="h-[170px] w-full"
              sizes="(max-width: 1200px) 100vw, 1140px"
              icon={m.type === "physique" ? <UserIcon size={26} /> : <Building2 size={26} />}
            />
          </Agrandir>
          <div className="px-6 py-5 flex gap-4">
            <LogoMark member={m} size={64} />
            <div className="min-w-0">
              <h1 className="m-0 mb-2 text-[clamp(22px,2.6vw,28px)]">{m.nom}</h1>
              <div className="flex gap-1.5 flex-wrap items-center">
                <PuceSecteur secteur={m.secteur} grand />
                {lieu ? (
                  <span className="inline-flex items-center gap-1 text-muted text-[13.4px]">
                    <MapPin size={13} className="shrink-0" aria-hidden /> {lieu}
                  </span>
                ) : null}
              </div>
              {m.siteweb ? (
                <a href={m.siteweb} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 mt-1 text-[13.2px] font-semibold text-accent no-underline hover:underline">
                  <Globe size={14} className="shrink-0" aria-hidden /> {affichageSite(m.siteweb)}
                </a>
              ) : null}
              <div className="flex gap-1.5 flex-wrap pt-2.5">
                {m.type === "physique" ? <Pill icon={<UserIcon size={10} />}>Indépendant</Pill> : null}
                {m.adhesion ? <Pill>Membre depuis {fmtDate(m.adhesion, { month: "long", year: "numeric" })}</Pill> : null}
              </div>
            </div>
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          {m.activite || m.desc ? (
            <Panneau titre="Présentation" teinte="degrade" className={FIXE}>
              {m.activite ? (
                <p className="m-0 font-semibold text-[14.5px]">
                  <TexteLie texte={m.activite} />
                </p>
              ) : null}
              {m.desc ? (
                <p className="m-0 mt-1.5 text-muted text-[14px] leading-relaxed max-w-[75ch] whitespace-pre-line">
                  <TexteLie texte={m.desc} />
                </p>
              ) : null}
            </Panneau>
          ) : null}

          {m.produits.length ? (
            <Panneau
              titre="Produits & services"
              sousTitre={`${m.produits.length} offre${m.produits.length > 1 ? "s" : ""} au catalogue du membre`}
              teinte="rouge"
              className={FIXE}
            >
              <CarrouselSection libelle={`Produits et services de ${m.nom}`}>
                {m.produits.map((prod, i) => (
                  <CarteService key={prod.id ?? i} produit={prod} seed={m.id + prod.label} />
                ))}
              </CarrouselSection>
            </Panneau>
          ) : null}
        </div>
      </div>
    </CadreEvenementsPublics>
  );
}
