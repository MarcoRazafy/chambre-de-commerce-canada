import { ListeIntervenants } from "@/components/Intervenants";
import { ProgrammeEtapes } from "@/components/ProgrammeEtapes";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  CheckCheck,
  Clock,
  CreditCard,
  MapPin,
} from "lucide-react";
import { EventCard } from "@/components/domaine/Evenements";
import { Visuel } from "@/components/domaine/Visuels";
import { Agrandir } from "@/components/Agrandir";
import { Partage } from "@/components/Partage";
import { CodeAccueil } from "@/components/CodeAccueil";
import { TexteEnrichi } from "@/components/TexteEnrichi";
import { TexteLie } from "@/components/TexteLie";
import { Banner, Card } from "@/components/ui";
import {
  CancelRegistrationButton,
  RegisterButton,
} from "@/components/forms/EventForms";
import { getEvent, getEvents, getRegistration } from "@/lib/requetes/evenements";
import { getMember, getContacts } from "@/lib/requetes/membres";
import { matriceQr } from "@/lib/qr";
import { prisma } from "@/lib/db";
import { fmtMontant } from "@/lib/membership";
import { modesBientot, modesMembres } from "@/lib/reglements";
import { FenetreMoyens } from "@/components/paiement/FenetreMoyens";
import { getCurrentUser } from "@/lib/session";
import { plageHoraire } from "@/lib/agenda";
import { fmtDate, fmtMoney, isPast } from "@/lib/format";

export default async function EvenementDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ regler?: string }>;
}) {
  const { id } = await params;
  const { regler } = await searchParams;
  const e = await getEvent(id);
  if (!e) notFound();
  const horaire = plageHoraire(e.debut, e.fin);

  const user = await getCurrentUser("membre");
  const [reg, tous, membre, contacts, modesPaiement] = await Promise.all([
    getRegistration(e.id, user.memberId),
    getEvents(),
    user.memberId ? getMember(user.memberId) : null,
    user.memberId ? getContacts(user.memberId) : [],
    e.payant ? modesMembres() : [],
  ]);

  const entreprise = membre?.nom ?? null;

  const aRegler =
    regler && user.memberId && e.payant
      ? await prisma.invoice.findFirst({
          where: { id: regler, memberId: user.memberId, statut: "envoyee" },
          select: {
            id: true,
            numero: true,
            objet: true,
            montant: true,
            devise: true,
          },
        })
      : null;

  const past = isPast(e.date);
  const restantes = e.cap - e.inscrits;

  const autres = tous
    .filter((a) => a.id !== e.id && !isPast(a.date))
    .slice(0, 3);

  const faits = [
    { cle: "Date", icone: <CalendarDays size={13} />, valeur: fmtDate(e.date) },
    horaire ? { cle: "Horaire", icone: <Clock size={13} />, valeur: horaire } : null,
    { cle: "Lieu", icone: <MapPin size={13} />, valeur: e.lieu },
    { cle: "Participation", icone: <CreditCard size={13} />, valeur: e.payant ? fmtMoney(e.prix) : "Gratuit" },
  ].filter((f) => f !== null);
  const colonneDroite = Boolean((reg && !past) || e.programme?.length);

  return (
    <>
      {aRegler ? (
        <FenetreMoyens
          facture={{
            id: aRegler.id,
            numero: aRegler.numero,
            objet: aRegler.objet,
            montant: fmtMontant(aRegler.montant, aRegler.devise),
          }}
          modes={modesPaiement}
          bientot={await modesBientot()}
          ouverteAuDepart
        />
      ) : null}
      <div className="relative rounded-[var(--radius-l)] overflow-hidden mb-4">
        <Agrandir
          src={e.photo}
          alt={e.titre}
          legende={e.titre}
          className="block"
        >
          <Partage nom={`evenement-${e.id}`}>
            <Visuel
              src={e.photo}
              alt={e.titre}
              seed={e.id}
              className="h-[300px] w-full"
              sizes="(max-width: 1024px) 100vw, 1000px"
              icon={<CalendarDays size={34} className="max-sm:hidden" />}
            />
          </Partage>
        </Agrandir>
        <div className="absolute inset-0 bg-linear-to-t from-[#0f1d2c]/90 via-[#0f1d2c]/35 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 p-6 flex flex-col gap-2">
          <div className="flex gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-[0.09em] px-2.5 py-1 rounded-md bg-white/15 text-white backdrop-blur-sm">
              {e.format}
            </span>
            {past ? (
              <span className="text-[11px] font-bold uppercase tracking-[0.09em] px-2.5 py-1 rounded-md bg-white/15 text-white backdrop-blur-sm">
                Déjà passé
              </span>
            ) : null}
          </div>
          <h1 className="m-0 text-white text-[30px] leading-[1.15] drop-shadow-sm">
            {e.titre}
          </h1>
          <div className="flex gap-4 flex-wrap text-[13.4px] text-white/85">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={15} /> {fmtDate(e.date)}
            </span>
            {horaire ? (
              <span className="inline-flex items-center gap-1.5">
                <Clock size={15} /> {horaire}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={15} /> {e.lieu}
            </span>
          </div>
        </div>
      </div>

      <Card className="p-0 overflow-hidden mb-4">
        <div className="grid grid-cols-2 lg:flex gap-px bg-line">
          {faits.map((f, i) => (
            <div
              key={f.cle}
              className={`bg-surface px-5 py-3.5 min-w-0 lg:flex-1 ${
                faits.length % 2 === 1 && i === faits.length - 1 ? "col-span-2" : ""
              }`}
            >
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
                <span className="text-faint shrink-0">{f.icone}</span>
                {f.cle}
              </div>
              <div className="mt-0.5 text-[14.5px] font-semibold text-ink">
                {f.valeur}
              </div>
            </div>
          ))}
          <div className="col-span-2 bg-surface px-5 py-3.5 flex items-center gap-x-3.5 gap-y-2 flex-wrap lg:shrink-0">
            {past ? (
              <span className="text-[13px] text-muted">Événement terminé</span>
            ) : reg?.aValider ? (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-warn">
                <Clock size={15} /> En attente de validation
              </span>
            ) : reg ? (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-success-strong">
                <CheckCheck size={15} /> Inscription confirmée
              </span>
            ) : restantes > 0 ? (
              <>
                <span className="text-[12.5px] text-muted whitespace-nowrap">
                  {restantes} place{restantes > 1 ? "s" : ""} restante
                  {restantes > 1 ? "s" : ""}
                </span>
                <RegisterButton
                  event={e}
                  libelle="S’inscrire"
                  entreprise={entreprise ?? ""}
                  contacts={contacts}
                  moi={user.id}
                  coordonnees={{ email: user.email, telephone: user.tel }}
                  modesPaiement={modesPaiement}
                />
              </>
            ) : (
              <span className="text-[13px] font-semibold text-ink">Complet</span>
            )}
          </div>
        </div>
      </Card>

      <div
        className={`grid gap-4 items-start grid-cols-[minmax(0,1fr)] ${
          colonneDroite ? "lg:grid-cols-[minmax(0,1fr)_380px]" : ""
        }`}
      >
        <Card className="p-0 divide-y divide-line min-w-0">
          <section className="px-6 py-5">
            <h2 className="m-0 mb-3 text-[17px]">À propos</h2>
            <TexteEnrichi texte={e.desc} className="text-muted text-[14.3px] leading-[1.75]" />
            {e.pourQui ? (
              <>
                <div className="surtitre text-faint mt-5 mb-1.5">Public visé</div>
                <p className="m-0 text-[14px] text-ink leading-relaxed">
                  <TexteLie texte={e.pourQui} />
                </p>
              </>
            ) : null}
          </section>

          {e.intervenants?.length ? (
            <section className="px-6 py-5">
              <h2 className="m-0 mb-3 text-[17px] flex items-baseline gap-2">
                {e.intervenants.length > 1 ? "Intervenants" : "Intervenant"}
                {e.intervenants.length > 1 ? (
                  <span className="text-[12.6px] font-semibold text-faint">
                    {e.intervenants.length}
                  </span>
                ) : null}
              </h2>
              <ListeIntervenants intervenants={e.intervenants} sobre />
            </section>
          ) : null}
        </Card>

        {colonneDroite ? (
          <div className="flex flex-col gap-4 min-w-0">
            {reg && !past ? (
              <Card className="px-6 py-5">
                <h2 className="m-0 mb-3 text-[17px]">Votre inscription</h2>
                {reg.aValider ? (
                  <>
                    <Banner
                      tone="warn"
                      icon={<Clock size={18} />}
                      title="Inscription en attente de validation"
                    >
                      {`${fmtMoney(e.prix * (reg.representants?.length ?? 1))} à régler auprès de l’équipe de la Chambre. Vos billets et vos QR codes partent par e-mail dès que le règlement est constaté.`}
                    </Banner>
                    <ul className="list-none m-0 mt-3.5 p-0 flex flex-col gap-1 text-[13px] text-muted">
                      {(reg.representants ?? []).map((r) => (
                        <li key={r.code}>{r.nom}</li>
                      ))}
                    </ul>
                    <div className="mt-3.5">
                      <CancelRegistrationButton eventId={e.id} />
                    </div>
                  </>
                ) : (
                  <>
                    <Banner
                      tone="ok"
                      icon={<CheckCheck size={18} />}
                      title="Inscription confirmée"
                    >
                      {(reg.representants ?? []).length > 1
                        ? `${reg.representants?.length} représentants : chacun présente son QR code à l’accueil.`
                        : `Code ${reg.code}`}
                    </Banner>
                    <div className="mt-3.5">
                      <CancelRegistrationButton eventId={e.id} />
                    </div>
                    {(reg.representants ?? [{ nom: "", code: reg.code }]).map(
                      (r) => (
                        <div key={r.code}>
                          {(reg.representants ?? []).length > 1 ? (
                            <div className="mt-4 -mb-1 text-[13px] font-semibold text-ink">
                              {r.nom}
                            </div>
                          ) : null}
                          <CodeAccueil
                            code={r.code}
                            {...matriceQr(r.code)}
                            billet={{
                              titre: e.titre,
                              quand: [fmtDate(e.date), horaire]
                                .filter(Boolean)
                                .join(" · "),
                              lieu: e.lieu,
                              participant: [r.nom || user.nom, entreprise]
                                .filter(Boolean)
                                .join(" · "),
                            }}
                          />
                        </div>
                      ),
                    )}
                  </>
                )}
              </Card>
            ) : null}

            {e.programme?.length ? (
              <Card className="px-6 py-5">
                <h2 className="m-0 mb-3.5 text-[17px]">Programme</h2>
                <ProgrammeEtapes etapes={e.programme} />
              </Card>
            ) : null}
          </div>
        ) : null}
      </div>

      {autres.length > 0 ? (
        <section className="mt-7">
          <h2 className="m-0 mb-3.5 text-[17px]">Autres rendez-vous à venir</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {autres.map((a) => (
              <EventCard
                key={a.id}
                event={a}
                href={`/membre/evenements/${a.id}`}
              />
            ))}
          </div>
        </section>
      ) : null}

      <div className="mt-5">
        <Link
          href="/membre/messagerie"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent no-underline hover:underline"
        >
          Une question ? Écrire à l’équipe <ArrowRight size={14} />
        </Link>
      </div>
    </>
  );
}
