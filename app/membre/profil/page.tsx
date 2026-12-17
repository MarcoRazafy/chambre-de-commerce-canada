import { notFound, redirect } from "next/navigation";
import { BoutonCertificat } from "@/components/BoutonCertificat";
import { CertificatAdhesion } from "@/components/Certificat";
import {
  Building2,
  CalendarClock,
  CalendarDays,
  Newspaper,
  Globe,
  User as UserIcon,
  MapPin,
  Sparkles,
} from "lucide-react";
import { LignesContacts, NeedsAndInterests, PuceSecteur } from "@/components/domaine/Membres";
import { LogoMark, Visuel } from "@/components/domaine/Visuels";
import { Agrandir } from "@/components/Agrandir";
import { CouvertureReglable } from "@/components/CouvertureReglable";
import { VideoPresentation } from "@/components/VideoPresentation";
import Link from "next/link";
import { Bloc, Onglets, Panneau, Vide } from "@/components/admin/ui";
import { activiteMembre } from "@/lib/maillage-donnees";
import { TexteLie } from "@/components/TexteLie";
import { CarrouselSection } from "@/components/CarrouselSection";
import { CarteService } from "@/components/CarteService";
import { AddContactButton, EditContactButton, RemoveContactButton } from "@/components/forms/membre/Contacts";
import { AjouterServiceButton, ModifierServiceButton, SupprimerServiceButton } from "@/components/forms/membre/Services";
import { EditProfileButton } from "@/components/forms/membre/Profil";
import { PROVISOIRE, saisi } from "@/lib/accueil";
import {
  Banner,
  BtnLink,
  Card,
  Pill,
  Saillant,
  StatusPill,
  ViewHead,
} from "@/components/ui";
import { getContacts, getMember } from "@/lib/requetes/membres";
import { getInvoices } from "@/lib/requetes/paiements";
import { getCurrentUser } from "@/lib/session";
import { affichageSite } from "@/lib/liens";
import { positionObjet } from "@/lib/cadrage";
import { getProfilChambre } from "@/lib/profil-chambre";
import { cadreVisible } from "@/lib/cadre-logo";
import { renouvellementCotisation } from "@/lib/agenda";
import { fmtDate } from "@/lib/format";
import { ADHESION_PENDING } from "@/lib/membership";

const CADRE_COUVERTURE = "h-[190px] w-full sm:h-[260px]";

const ONGLETS = ["profil", "activite"] as const;
type Onglet = (typeof ONGLETS)[number];
const ICONES_ACTIVITE = { evenement: CalendarDays, rendezvous: CalendarClock, publication: Newspaper, relation: Sparkles };

export default async function ProfilPage({
  searchParams,
}: {
  searchParams: Promise<{ onglet?: string }>;
}) {
  const { onglet: demande } = await searchParams;
  if (demande === "factures") redirect("/membre/cotisations");
  const onglet: Onglet = ONGLETS.includes(demande as Onglet) ? (demande as Onglet) : "profil";
  const user = await getCurrentUser("membre");
  const m = await getMember(user.memberId!);
  if (!m) notFound();
  const [myInvoices, contacts, activite, chambre] = await Promise.all([
    getInvoices(m.id),
    getContacts(m.id),
    activiteMembre(m.id),
    getProfilChambre(),
  ]);
  const page = "/membre/profil";

  const pending = ADHESION_PENDING.includes(m.statut);
  const renouvellement = renouvellementCotisation({
    factures: myInvoices,
    adhesion: m.adhesion,
    aJour: m.statut === "a_jour",
  });

  return (
    <>
      <ViewHead
        title={<>Mon <Saillant>entreprise</Saillant></>}
        action={
          <div className="flex gap-2 flex-wrap">
            <EditProfileButton
              memberId={m.id}
              nom={saisi(m.nom, PROVISOIRE.entreprise)}
              independant={m.type === "physique"}
              ville={m.ville}
              pays={m.pays}
              motivation={m.motivation}
              secteur={saisi(m.secteur, PROVISOIRE.secteur)}
              activite={m.activite}
              desc={m.desc}
              besoins={m.besoins}
              interets={m.interets}
              siteweb={m.siteweb}
              cover={m.cover}
              logo={m.logo}
            />
            {!pending ? (
              <BoutonCertificat>
                <CertificatAdhesion membre={m} fin={renouvellement} site={chambre.site} logo={chambre.logo} chambre={chambre.nom} cadreLogo={await cadreVisible(chambre.logo)} />
              </BoutonCertificat>
            ) : null}
          </div>
        }
      />

      {m.accueilEnCours ? (
        <div className="mb-5">
          <Banner
            tone="ok"
            icon={<Sparkles size={18} />}
            title="Votre inscription n’est pas terminée"
            action={
              <BtnLink href="/bienvenue" variant="primary" sm>
                Reprendre
              </BtnLink>
            }
          >
            Quatre étapes : vous, votre entreprise, votre formule et votre
            activité. Une fois terminées, votre fiche est complète dans
            l’annuaire et l’équipe peut examiner votre demande.
          </Banner>
        </div>
      ) : null}

      <Card className="overflow-hidden mb-[22px] p-0">
        <CouvertureReglable
          memberId={m.id}
          src={m.cover}
          cadrage={m.cadrage}
          retour="/membre/profil"
          className={CADRE_COUVERTURE}
        >
          <Agrandir
            src={m.cover}
            alt={`Couverture de ${m.nom}`}
            legende={m.nom}
          >
            <Visuel
              src={m.cover}
              position={positionObjet(m.cadrage)}
              alt=""
              seed={m.id}
              className={CADRE_COUVERTURE}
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
        </CouvertureReglable>
        <div className="flow-root p-[22px]">
          <div>
            <div className="flex gap-4">
              <LogoMark member={m} size={64} />
              <div>
                <h1 className="m-0 mb-2 text-[22px]">{m.nom}</h1>
                <div className="flex gap-1.5 flex-wrap items-center">
                  <PuceSecteur secteur={m.secteur} grand />
                  <span className="inline-flex items-center gap-1 text-muted text-[13.4px]">
                    <MapPin size={13} /> {m.ville}
                    {m.pays ? ` · ${m.pays}` : ""}
                  </span>
                </div>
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
                  <StatusPill status={m.statut} />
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

          </div>

        </div>
      </Card>

      <Onglets
        actif={onglet}
        onglets={[
          { cle: "profil", libelle: "Profil", href: page },
          { cle: "activite", libelle: "Activité", href: `${page}?onglet=activite` },
        ]}
      />

      {onglet === "profil" ? (
        <div className="grid gap-4 items-start grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px]">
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

              <div className="px-6 py-5">
                <NeedsAndInterests member={m} aRemplir sobre />
              </div>

              {m.motivation ? (
                <Bloc titre="Vos motivations">
                  <p className="m-0 text-[14px] text-muted leading-relaxed max-w-[75ch] whitespace-pre-line">
                    <TexteLie texte={m.motivation} />
                  </p>
                </Bloc>
              ) : null}
            </Card>

            <Card className="p-0">
              <Bloc
                titre={m.type === "physique" ? "Contact" : "Contacts"}
                compte={contacts.length > 1 ? contacts.length : undefined}
                action={<AddContactButton memberId={m.id} />}
              >
                {contacts.length ? (
                  <LignesContacts
                    contacts={contacts}
                    actionContact={(c) => (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <EditContactButton contact={c} seul={contacts.length === 1} nu />
                        {contacts.length > 1 ? (
                          <RemoveContactButton contactId={c.id} nom={c.nom} nu />
                        ) : null}
                      </div>
                    )}
                  />
                ) : (
                  <p className="m-0 text-[13.4px] text-muted">Aucun contact déclaré.</p>
                )}
              </Bloc>
            </Card>

            <Card className="p-0">
              <Bloc
                titre="Produits et services"
                compte={
                  m.produits.length
                    ? `${m.produits.length} offre${m.produits.length > 1 ? "s" : ""}`
                    : undefined
                }
                action={<AjouterServiceButton memberId={m.id} />}
              >
                {m.produits.length ? (
                  <CarrouselSection libelle={`Produits et services de ${m.nom}`}>
                    {m.produits.map((p, i) => (
                      <CarteService
                        key={p.id ?? i}
                        produit={p}
                        seed={m.id + p.label}
                        actions={
                          <>
                            <ModifierServiceButton produit={p} />
                            <SupprimerServiceButton
                              produitId={p.id!}
                              label={p.label}
                            />
                          </>
                        }
                      />
                    ))}
                  </CarrouselSection>
                ) : (
                  <p className="m-0 text-[13.4px] text-muted">
                    Aucune offre pour le moment.
                  </p>
                )}
              </Bloc>
            </Card>
          </div>

          <div className="flex flex-col gap-4">
            <Card className="p-0">
              <Bloc titre="Vidéo de l’entreprise">
                <VideoPresentation memberId={m.id} nom={m.nom} fichier={m.video} gestion={page} />
              </Bloc>
            </Card>
          </div>
        </div>
      ) : null}

      {onglet === "activite" ? (
        <Panneau titre="Mon activité" sousTitre="Vos inscriptions et rendez-vous" teinte="degrade" corpsClassName="px-6 pb-4">
          {activite.length ? (
            <ul className="list-none m-0 p-0">
              {activite.map((a, i) => {
                const Icone = ICONES_ACTIVITE[a.icone];
                return (
                  <li key={i} className="border-t border-line first:border-t-0">
                    <Link href={a.lien} className="flex items-center gap-3 py-3 no-underline group">
                      <span className="tuile tuile-sm tuile-bleue shrink-0"><Icone size={18} /></span>
                      <span className="min-w-0 flex-1 text-[13.6px] text-ink group-hover:text-accent">{a.texte}</span>
                      <span className="text-[12px] text-muted shrink-0">{fmtDate(a.quand.slice(0, 10))}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Vide>Pas encore d’activité : inscrivez-vous à un événement ou prenez rendez-vous avec la Chambre.</Vide>
          )}
        </Panneau>
      ) : null}

    </>
  );
}
