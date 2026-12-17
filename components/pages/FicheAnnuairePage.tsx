import { notFound } from "next/navigation";
import { Partage } from "@/components/Partage";
import {
  Building2,
  Globe,
  User as UserIcon,
} from "lucide-react";
import { LignesContacts, NeedsAndInterests, PuceSecteur } from "@/components/domaine/Membres";
import { Bloc } from "@/components/admin/ui";
import { LogoMark, Visuel } from "@/components/domaine/Visuels";
import { Agrandir } from "@/components/Agrandir";
import { VideoPresentation } from "@/components/VideoPresentation";
import { TexteLie } from "@/components/TexteLie";
import { CarrouselSection } from "@/components/CarrouselSection";
import { CarteService } from "@/components/CarteService";
import { BoutonMessage } from "@/components/forms/MessageMembre";
import { Card, Pill } from "@/components/ui";
import { getContacts, getMember } from "@/lib/requetes/membres";
import { fmtDate } from "@/lib/format";
import { affichageSite } from "@/lib/liens";
import { positionObjet } from "@/lib/cadrage";

export async function FicheAnnuairePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const m = await getMember(id);
  if (!m || m.statut === "candidature") notFound();
  const contacts = await getContacts(m.id);

  const aBesoins = Boolean((m.besoins ?? "").trim() || (m.interets ?? "").trim());

  return (
    <>
      <Card className="overflow-hidden p-0 mb-4">
        <Agrandir src={m.cover} alt={`Couverture de ${m.nom}`} legende={m.nom}>
          <Visuel
            src={m.cover}
            position={positionObjet(m.cadrage)}
            alt=""
            seed={m.id}
            className="h-[190px] w-full sm:h-[260px]"
            sizes="(max-width: 1024px) 100vw, 900px"
            icon={
              m.type === "physique" ? (
                <UserIcon size={26} />
              ) : (
                <Building2 size={26} />
              )
            }
          />
        </Agrandir>
        <div className="px-6 py-5 flex gap-5 flex-wrap items-start justify-between">
          <div className="flex gap-4 min-w-0">
            <Partage nom={`membre-${m.id}`}>
              <div className="shrink-0">
                <LogoMark member={m} size={64} />
              </div>
            </Partage>
            <div className="min-w-0">
              <h1 className="m-0 mb-2 text-[22px]">{m.nom}</h1>
              <PuceSecteur secteur={m.secteur} grand />
              {m.siteweb ? (
                <a
                  href={m.siteweb}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-1 text-[13.2px] font-semibold text-accent no-underline hover:underline"
                >
                  <Globe size={14} className="shrink-0" />
                  {affichageSite(m.siteweb)}
                </a>
              ) : null}
              <div className="flex gap-1.5 flex-wrap pt-2.5">
                {m.type === "physique" ? (
                  <Pill icon={<UserIcon size={10} />}>
                    Indépendant · personne physique
                  </Pill>
                ) : null}
                <Pill>
                  Membre depuis {fmtDate(m.adhesion, { year: "numeric" })}
                </Pill>
              </div>
            </div>
          </div>
          <BoutonMessage memberId={m.id} space="membre" />
        </div>
      </Card>

      <div
        className={`grid gap-4 items-start grid-cols-[minmax(0,1fr)] ${
          m.video ? "lg:grid-cols-[minmax(0,1fr)_360px]" : ""
        }`}
      >
        <div className="flex flex-col gap-4 min-w-0">
          <Card className="p-0 divide-y divide-line">
            <Bloc titre="Présentation">
              <p className="m-0 font-semibold text-[14.5px]">
                <TexteLie texte={m.activite} />
              </p>
              <p className="m-0 mt-1.5 text-muted text-[14px] leading-relaxed max-w-[75ch] whitespace-pre-line">
                <TexteLie texte={m.desc} />
              </p>
            </Bloc>
            {aBesoins ? (
              <div className="px-6 py-5">
                <NeedsAndInterests member={m} sobre />
              </div>
            ) : null}
          </Card>

          {contacts.length ? (
            <Card className="p-0">
              <Bloc
                titre={m.type === "physique" ? "Contact" : "Contacts"}
                compte={contacts.length > 1 ? contacts.length : undefined}
              >
                <LignesContacts contacts={contacts} />
              </Bloc>
            </Card>
          ) : null}

          <Card className="p-0">
            <Bloc
              titre="Produits et services"
              compte={
                m.produits.length
                  ? `${m.produits.length} offre${m.produits.length > 1 ? "s" : ""}`
                  : undefined
              }
            >
              {m.produits.length ? (
                <CarrouselSection libelle={`Produits et services de ${m.nom}`}>
                  {m.produits.map((p, i) => (
                    <CarteService
                      key={p.id ?? i}
                      produit={p}
                      seed={m.id + p.label}
                    />
                  ))}
                </CarrouselSection>
              ) : (
                <p className="m-0 text-[13.4px] text-muted">
                  Cette entreprise n’a pas encore présenté ses produits et services.
                </p>
              )}
            </Bloc>
          </Card>
        </div>

        {m.video ? (
          <Card className="p-0">
            <Bloc titre="Vidéo de l’entreprise">
              <VideoPresentation memberId={m.id} nom={m.nom} fichier={m.video} />
            </Bloc>
          </Card>
        ) : null}
      </div>
    </>
  );
}
