import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Lock,
  Mail,
  MapPin,
} from "lucide-react";
import { AvatarRond } from "@/components/domaine/Visuels";
import { OfferCard } from "@/components/domaine/Offres";
import { RegisterButton } from "@/components/forms/EventForms";
import { Card, Saillant } from "@/components/ui";
import { plageHoraire } from "@/lib/agenda";
import { fmtMoney, isPast, parseISO } from "@/lib/format";
import {
  ADHESION_PENDING,
  isOverdueWarning,
  joursDeRetard,
  retardBloque,
  retardLectureSeule,
  seuilRestriction,
} from "@/lib/membership";
import { getContacts, getMember, getMembresAnnuaire } from "@/lib/requetes/membres";
import { getEvents, getRegistrations } from "@/lib/requetes/evenements";
import { getDernieresOffres, getServices } from "@/lib/requetes/offres";
import { getResources } from "@/lib/requetes/ressources";
import { getUnreadTotal } from "@/lib/requetes/messagerie";
import { modesMembres } from "@/lib/reglements";
import { OFFRES_ACCUEIL } from "@/lib/offres";
import { getCurrentUser } from "@/lib/session";
import { type Fonction } from "@/lib/fonctions-plateforme";
import { offreDeLaChambre } from "@/lib/offre-chambre";
import { initialesDe, teinteDe } from "@/lib/avatars";

export default async function VueDEnsemble() {
  const user = await getCurrentUser("membre");
  const membreOuNull = await getMember(user.memberId!);
  if (!membreOuNull) notFound();
  const me = membreOuNull;

  const [
    events,
    annuaire,
    inscriptions,
    nonLus,
    offres,
    ressources,
    services,
    contacts,
    modesPaiement,
    offre,
  ] = await Promise.all([
    getEvents(),
    getMembresAnnuaire(),
    getRegistrations(me.id),
    getUnreadTotal(user.id),
    getDernieresOffres(OFFRES_ACCUEIL),
    getResources(),
    getServices(),
    getContacts(me.id),
    modesMembres(),
    offreDeLaChambre(),
  ]);

  const aVenir = events.filter((e) => !isPast(e.date));
  const prochain = aVenir[0];
  const dejaInscrit = prochain
    ? inscriptions.some((r) => r.eventId === prochain.id)
    : false;

  const aDecouvrir = annuaire.filter((m) => m.id !== me.id).slice(0, 3);
  const ressource = ressources[0];
  const service = services.find((s) => s.type === "payant") ?? services[0];

  const enAttente = ADHESION_PENDING.includes(me.statut);
  const bloque = retardBloque(me);
  const lecture = retardLectureSeule(me);
  const enRetard = isOverdueWarning(me);
  const ouverte = (f: Fonction) => !offre || offre.fonctions.includes(f);
  const raccourcis = [
    ouverte("messagerie") ? (
      <Raccourci
        key="messagerie"
        icone={<Mail size={14} />}
        surtitre="Vos échanges"
        titre={`${nonLus} nouveau${nonLus > 1 ? "x" : ""} message${nonLus > 1 ? "s" : ""}`}
        lien="Ouvrir la messagerie"
        href="/membre/messagerie"
      />
    ) : null,
    ressource && ouverte("ressources") ? (
      <Raccourci
        key="ressource"
        icone={<FileText size={14} />}
        surtitre="Ressource à découvrir"
        titre={ressource.titre}
        pastille={ressource.type === "gratuit" ? "Inclus" : fmtMoney(ressource.prix)}
        lien="Consulter"
        href="/membre/ressources"
      />
    ) : null,
    service && ouverte("ressources") ? (
      <Raccourci
        key="service"
        icone={<Briefcase size={14} />}
        surtitre="Services de la Chambre"
        titre={service.titre}
        lien="Voir les services"
        href="/membre/offres-cancham"
      />
    ) : null,
  ].filter(Boolean);

  return (
    <>
      <div className="flex items-start justify-between gap-6 flex-wrap mb-6">
        <div>
          <span className="surtitre text-faint">
            Votre espace membre
          </span>
          <h1 className="text-[clamp(28px,3.4vw,38px)] m-0 mt-2">
            Bonjour <Saillant>{user.nom.split(" ")[0]}</Saillant>,
          </h1>
        </div>
      </div>

      <BandeauAdhesion
        enAttente={enAttente}
        bloque={bloque}
        lecture={lecture}
        enRetard={enRetard}
        jours={joursDeRetard(me)}
        blocage={seuilRestriction(me)}
      />

      {ouverte("offres") ? (
      <Card className="px-6 py-5 mb-4">
        <h2 className="text-[17px] m-0 mb-3.5">Offres et promotions</h2>

        {offres.length ? (
          <div className="cascade grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {offres.map((o) => (
              <OfferCard key={o.id} offer={o} />
            ))}
          </div>
        ) : (
          <p className="m-0 text-[13.5px] text-muted">
            Aucune offre mise en avant pour le moment.
          </p>
        )}
      </Card>
      ) : null}

      <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px] items-start">
        <div className="flex flex-col gap-4 min-w-0">
          {ouverte("evenements") ? (
            prochain ? (
              <Card className="p-0 overflow-hidden grid sm:grid-cols-[250px_minmax(0,1fr)]">
                <Link
                  href={`/membre/evenements/${prochain.id}`}
                  aria-label={prochain.titre}
                  className="relative block min-h-[150px] sm:min-h-[176px] bg-surface-2 overflow-hidden group"
                >
                  {prochain.photo ? (
                    <Image
                      src={prochain.photo}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 100vw, 250px"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <span className="absolute inset-0 grid place-items-center text-faint">
                      <CalendarDays size={30} />
                    </span>
                  )}
                  <PastilleDate date={prochain.date} />
                </Link>

                <div className="px-6 py-5 flex flex-col gap-2 min-w-0">
                  <p className="surtitre text-faint m-0">Votre prochain rendez-vous</p>
                  <h2 className="text-[18px] m-0">{prochain.titre}</h2>
                  <div className="flex gap-x-4 gap-y-1 flex-wrap text-[13px] text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={14} /> {prochain.lieu}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={14} />{" "}
                      {plageHoraire(prochain.debut, prochain.fin) ??
                        prochain.format}
                    </span>
                  </div>

                  <div className="flex items-center gap-x-3.5 gap-y-2.5 flex-wrap mt-auto pt-2">
                    <span className="inline-flex items-center text-[12px] font-semibold px-3 py-1.5 rounded-md bg-success-soft text-success-strong">
                      {prochain.payant ? fmtMoney(prochain.prix) : "Inclus"}
                    </span>

                    {dejaInscrit ? (
                      <Link
                        href={`/membre/evenements/${prochain.id}`}
                        className="btn-contour btn-contour-sm text-success hover:bg-success-soft"
                      >
                        <CheckCircle2 size={15} /> Inscrit
                      </Link>
                    ) : (
                      <RegisterButton
                        event={prochain}
                        entreprise={me.nom}
                        contacts={contacts}
                        moi={user.id}
                        coordonnees={{ email: user.email, telephone: user.tel }}
                        modesPaiement={modesPaiement}
                        libelle="M’inscrire"
                      />
                    )}

                    <LienSuite href="/membre/evenements">Tous les événements</LienSuite>
                  </div>
                </div>
              </Card>
            ) : (
              <Card className="px-6 py-5">
                <p className="surtitre text-faint m-0 mb-2">Votre prochain rendez-vous</p>
                <p className="m-0 mb-2 text-[13.5px] text-muted">Aucun rendez-vous programmé.</p>
                <LienSuite href="/membre/evenements">Tous les événements</LienSuite>
              </Card>
            )
          ) : null}

          {raccourcis.length ? (
            <div className="grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(190px,1fr))]">
              {raccourcis}
            </div>
          ) : null}
        </div>

        <Card className="px-6 py-5">
          <h2 className="text-[17px] m-0 mb-1">Votre réseau</h2>

          <div className="flex flex-col">
            {aDecouvrir.map((m, i) => (
              <Link
                key={m.id}
                href={`/membre/annuaire/${m.id}`}
                className={`flex items-center gap-3.5 py-3 no-underline group ${
                  i < aDecouvrir.length - 1 ? "border-b border-line" : ""
                }`}
              >
                <AvatarRond
                  src={m.photo}
                  alt={m.nom}
                  initiales={initialesDe(m.nom)}
                  taille={42}
                  className="text-[13px]"
                  style={teinteDe(m.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-ink truncate">
                    {m.nom}
                  </span>
                  <span className="block text-[12.5px] text-muted truncate">
                    {m.secteur}
                  </span>
                </span>
                <ChevronRight
                  size={17}
                  className="text-faint shrink-0 group-hover:text-accent"
                />
              </Link>
            ))}
          </div>

          <div className="mt-2.5">
            <LienSuite href="/membre/annuaire">Ouvrir l’annuaire</LienSuite>
          </div>
        </Card>
      </div>
    </>
  );
}

function LienSuite({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent no-underline hover:underline whitespace-nowrap"
    >
      {children} <ArrowRight size={14} />
    </Link>
  );
}

function BandeauAdhesion({
  enAttente,
  bloque,
  lecture,
  enRetard,
  jours,
  blocage,
}: {
  enAttente: boolean;
  bloque: boolean;
  lecture: boolean;
  enRetard: boolean;
  jours: number;
  /** Délai avant restriction ; null si la Chambre ne restreint jamais */
  blocage: number | null;
}) {
  if (!enAttente && !bloque && !lecture && !enRetard) return null;

  const contenu = enAttente
    ? {
        icone: <Clock size={22} />,
        titre: "Cotisation à régler",
        texte:
          "L’accès complet à votre espace est activé dès le règlement de la cotisation.",
        pastille: "En attente",
      }
    : bloque
      ? {
          icone: <Lock size={22} />,
          titre: `Accès restreint : ${jours} jours de retard`,
          texte:
            "Régularisez votre cotisation pour retrouver l’ensemble de vos services.",
          pastille: "Restreint",
        }
      : lecture
        ? {
            icone: <Eye size={22} />,
            titre: `Lecture seule : ${jours} jours de retard`,
            texte:
              "Réglez votre cotisation pour pouvoir de nouveau vous inscrire, réserver et télécharger.",
            pastille: "Lecture seule",
          }
      : enRetard
        ? {
            icone: <Clock size={22} />,
            titre: "Cotisation en retard",
            texte: blocage === null
              ? `Votre cotisation a ${jours} jour${jours > 1 ? "s" : ""} de retard : régularisez-la dès que possible.`
              : `Régularisez avant ${blocage} jours de retard (${jours}/${blocage} écoulés).`,
            pastille: "À régulariser",
          }
        : {
            icone: <Clock size={22} />,
            titre: "Cotisation en retard",
            texte: "Régularisez votre cotisation pour conserver votre accès.",
            pastille: "À régulariser",
          };

  return (
    <div className="flex items-center gap-4 flex-wrap rounded-xl border-l-4 px-5 py-4 mb-5 bg-bad-soft border-l-bad border border-bad/25">
      <span className="text-bad">{contenu.icone}</span>

      <div className="min-w-0 flex-1">
        <div className="text-[15.5px] font-semibold text-ink">
          {contenu.titre}
        </div>
        <div className="text-[13.5px] text-muted mt-0.5">{contenu.texte}</div>
      </div>

      <span className="text-[12.5px] font-semibold px-3.5 py-1.5 rounded-full bg-bad/20 text-bad">
        {contenu.pastille}
      </span>

      <Link
        href="/membre/cotisations"
        className="btn-contour btn-contour-sm border-line text-muted hover:bg-surface-2"
      >
        Voir ma cotisation
      </Link>
    </div>
  );
}

function PastilleDate({ date }: { date: string }) {
  const d = parseISO(date);
  const mois = d
    .toLocaleDateString("fr-FR", { month: "short" })
    .replace(".", "")
    .toUpperCase();
  return (
    <span className="absolute left-3.5 top-3.5 w-[64px] rounded-xl bg-surface text-ink text-center py-2 shadow-[0_4px_14px_rgb(15_29_44/0.25)]">
      <span className="titre block text-[23px] leading-none">
        {d.getDate()}
      </span>
      <span className="block text-[10.5px] font-bold tracking-wider mt-1">
        {mois}
      </span>
    </span>
  );
}

function Raccourci({
  icone,
  surtitre,
  titre,
  pastille,
  lien,
  href,
}: {
  icone: React.ReactNode;
  surtitre: string;
  titre: string;
  pastille?: string;
  lien: string;
  href: string;
}) {
  return (
    <Card className="p-5 flex flex-col gap-1 min-w-0">
      <div className="flex items-center gap-2 text-[12.6px] font-semibold text-muted">
        <span className="text-faint shrink-0">{icone}</span>
        {surtitre}
      </div>
      <div className="text-[14.5px] font-semibold text-ink">{titre}</div>
      {pastille ? (
        <span className="self-start text-[11.5px] font-semibold px-2.5 py-1 rounded-md bg-success-soft text-success-strong">
          {pastille}
        </span>
      ) : null}
      <div className="mt-auto pt-1.5">
        <LienSuite href={href}>{lien}</LienSuite>
      </div>
    </Card>
  );
}
