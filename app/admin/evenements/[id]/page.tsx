import Image from "next/image";
import { Partage } from "@/components/Partage";
import Link from "next/link";
import { ListeIntervenants } from "@/components/Intervenants";
import { ProgrammeEtapes } from "@/components/ProgrammeEtapes";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mail,
  Download,
  MapPin,
  Pencil,
  Search,
  Ticket,
  UserPlus,
  Check,
  UserRound,
  Users,
  X,
  Globe,
  LockKeyhole,
} from "lucide-react";
import { LienFleche, Onglets, Vide } from "@/components/admin/ui";
import { prixBillet } from "@/lib/billets-evenement";
import { ScannerQr } from "@/components/admin/ScannerQr";
import { CourrielEvenement } from "@/components/admin/CourrielEvenement";
import { CourrielsInscrits } from "@/components/admin/CourrielsInscrits";
import {
  AddAttendeeButton,
  ValiderInscriptionButton,
  AttendanceButton,
  DeleteEventButton,
} from "@/components/forms/EventForms";
import { TexteEnrichi } from "@/components/TexteEnrichi";
import { Card, Pill } from "@/components/ui";
import { plageHoraire } from "@/lib/agenda";
import { fmtDate, fmtMoney } from "@/lib/format";
import { getEvent } from "@/lib/requetes/evenements";
import { getMembers } from "@/lib/requetes/membres";
import { getParticipants } from "@/lib/queries-admin";
import { estTermine, maintenant, marquerAbsentsPasses } from "@/lib/presences";
import { plat } from "@/lib/texte";
import { getFuseau } from "@/lib/fuseau-chambre";
import { BoutonPartage } from "@/components/evenements/PartageEvenement";
import { MenuParticipant } from "@/components/admin/MenuParticipant";
import { matriceQr } from "@/lib/qr";
import { regrouperEnAttente } from "@/lib/inscriptions-en-attente";
import { lienBillet } from "@/lib/billet-public";
import { urlPublique } from "@/lib/courriel";
import { partagePourEvenement } from "@/lib/evenements-publics";
import { chambreCourante } from "@/lib/chambre-courante";

const ONGLETS = [
  { cle: "tous", libelle: "Tous" },
  { cle: "a_valider", libelle: "À valider" },
  { cle: "attendus", libelle: "À accueillir" },
  { cle: "presents", libelle: "Présents" },
  { cle: "absents", libelle: "Absents" },
] as const;

const STATUT_ONGLET = {
  a_valider: "a_valider",
  attendus: "confirme",
  presents: "present",
  absents: "absent",
} as const;

const TAILLES = [
  { cle: "10", libelle: "10" },
  { cle: "50", libelle: "50" },
  { cle: "tout", libelle: "Tout" },
] as const;

const ORIGINES: Record<"membre" | "public" | "equipe", { ton: "info" | "accent" | "muted"; libelle: string }> = {
  membre: { ton: "info", libelle: "Espace membre" },
  public: { ton: "muted", libelle: "Page publique" },
  equipe: { ton: "muted", libelle: "Ajouté par l’équipe" },
};

const PASTILLES = {
  a_valider: { ton: "muted", libelle: "À valider" },
  confirme: { ton: "warn", libelle: "Inscrit" },
  present: { ton: "ok", libelle: "Présent" },
  absent: { ton: "bad", libelle: "Absent" },
} as const;

export default async function EvenementAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    onglet?: string;
    q?: string;
    vue?: string;
    rappel?: string;
    confirmation?: string;
    ecrire?: string;
    lettre?: string;
    par?: string;
    page?: string;
  }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const e = await getEvent(id);
  const partage = e?.public ? await partagePourEvenement(await chambreCourante(), id) : null;
  if (!e) notFound();

  await marquerAbsentsPasses(id);
  const [participants, membres] = await Promise.all([
    getParticipants(id),
    getMembers(),
  ]);

  const onglet = ONGLETS.some((o) => o.cle === sp.onglet)
    ? (sp.onglet as (typeof ONGLETS)[number]["cle"])
    : "tous";
  const recherche = sp.q?.trim() ?? "";
  const fuseau = await getFuseau();
  const passe = estTermine({ date: e.date, fin: e.fin ?? null }, fuseau);

  const trouves = recherche
    ? participants.filter((p) =>
        plat(
          `${p.nom} ${p.fonction ?? ""} ${p.entreprise} ${p.email} ${p.telephone ?? ""}`,
        ).includes(plat(recherche)),
      )
    : participants;
  const liste =
    onglet === "tous"
      ? trouves
      : trouves.filter((p) => p.statut === STATUT_ONGLET[onglet]);

  const compte = (s: "a_valider" | "confirme" | "present" | "absent") =>
    participants.filter((p) => p.statut === s).length;
  const presents = compte("present");
  const restantes = Math.max(0, e.cap - participants.length);
  const pluriel = (n: number, mot: string) => (n > 1 ? `${mot}s` : mot);
  const parts = [
    { cle: "presents", n: presents, libelle: pluriel(presents, "présent"), couleur: "bg-success", toujours: true },
    { cle: "attendus", n: compte("confirme"), libelle: "à accueillir", couleur: "bg-navy/45", toujours: !passe },
    { cle: "a_valider", n: compte("a_valider"), libelle: "à valider", couleur: "bg-warn", toujours: false },
    { cle: "absents", n: compte("absent"), libelle: pluriel(compte("absent"), "absent"), couleur: "bg-bad", toujours: passe },
  ].filter((p) => p.toujours || p.n > 0);
  const echelle = Math.max(e.cap, participants.length, 1);

  const vueListe = sp.vue === "inscrits";
  const vueRappel = sp.vue === "rappel" || (sp.vue === "courriel" && !!sp.rappel);
  const vueCourriel = sp.vue === "courriel" && !vueRappel;
  const par = TAILLES.some((t) => t.cle === sp.par)
    ? (sp.par as (typeof TAILLES)[number]["cle"])
    : "10";
  const taille = par === "tout" ? Math.max(liste.length, 1) : Number(par);
  const pages = Math.max(1, Math.ceil(liste.length / taille));
  const page = Math.min(Math.max(1, Number(sp.page) || 1), pages);
  const visibles = liste.slice((page - 1) * taille, page * taille);

  // Onglet « À valider » : par inscription, entière dès qu'une de ses personnes correspond à la recherche
  const retenus = new Set(liste.map((p) => p.id));
  const attentes =
    onglet === "a_valider"
      ? regrouperEnAttente(participants).filter((a) => a.personnes.some((p) => retenus.has(p.id)))
      : [];
  // Lien de la relance : la page membre, ou la page des billets du visiteur
  const liensRelance = new Map(
    await Promise.all(
      attentes.map(
        async (a) =>
          [
            a.cle,
            a.origine === "public" && a.code
              ? await lienBillet(id, a.code)
              : await urlPublique(`/membre/evenements/${id}`),
          ] as const,
      ),
    ),
  );

  const base = `/admin/evenements/${id}`;
  const adresse = (
    change: { onglet?: string; par?: string; page?: number } = {},
  ) => {
    const o = change.onglet ?? onglet;
    const t = change.par ?? par;
    const n = change.page ?? 1;
    const q = new URLSearchParams({ vue: "inscrits" });
    if (o !== "tous") q.set("onglet", o);
    if (recherche) q.set("q", recherche);
    if (t !== "10") q.set("par", t);
    if (n > 1) q.set("page", String(n));
    return `${base}?${q}`;
  };
  const ici = adresse({ page });
  const lien = (o: string) => adresse({ onglet: o });
  const billetsMembres = e.billets?.membres ?? [];
  const billetsPublic = e.billets?.public ?? [];
  // Invité de l'équipe : les deux listes, précisées quand les noms peuvent se confondre
  const tousBillets =
    billetsMembres.length && billetsPublic.length
      ? [
          ...billetsMembres.map((b) => ({ id: b.id, nom: `${b.nom} (membres)` })),
          ...billetsPublic.map((b) => ({ id: b.id, nom: `${b.nom} (public)` })),
        ]
      : [...billetsMembres, ...billetsPublic];
  const menu = (p: (typeof participants)[number]) => (
    <MenuParticipant
      attendeeId={p.id}
      eventId={e.id}
      nom={p.nom}
      email={p.email.includes("@") ? p.email : null}
      billetId={p.billetId}
      billets={
        p.statut === "a_valider"
          ? []
          : p.origine === "membre"
            ? billetsMembres
            : p.origine === "public"
              ? billetsPublic
              : tousBillets
      }
      // Pas de QR code tant que l'inscription n'est pas validée
      qr={
        p.code && p.statut !== "a_valider"
          ? {
              code: p.code,
              ...matriceQr(p.code),
              billet: {
                titre: e.titre,
                quand: [fmtDate(e.date), plageHoraire(e.debut, e.fin)].filter(Boolean).join(" · "),
                lieu: e.lieu,
                participant: [p.nom, p.entreprise].filter(Boolean).join(" · "),
              },
            }
          : null
      }
      retour={ici}
    />
  );
  const bascule = (o: string) =>
    vueListe && onglet === o ? base : adresse({ onglet: o, par });

  return (
    <>
      <Link
        href="/admin/evenements"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted no-underline hover:text-accent mb-4"
      >
        <ArrowLeft size={14} /> Tous les événements
      </Link>

      <Card className="p-0 overflow-hidden mb-5">
        <div className="grid md:grid-cols-[320px_1fr]">
          <Partage nom={`evenement-${e.id}`}>
            <div className="relative aspect-[16/10] md:aspect-auto md:min-h-[210px] bg-surface-2">
              {e.photo ? (
                <Image
                  src={e.photo}
                  alt={e.titre}
                  fill
                  sizes="(max-width: 768px) 100vw, 320px"
                  className="object-cover"
                />
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-faint">
                  <CalendarDays size={32} />
                </span>
              )}
            </div>
          </Partage>
          <div className="p-6 flex flex-col gap-3 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Pill tone={passe ? "muted" : "ok"} nu>
                {passe ? "Passé" : "À venir"}
              </Pill>
              <Pill>{e.format}</Pill>
              <Pill tone={e.payant ? "warn" : "ok"}>
                Membres · {e.payant ? fmtMoney(e.prix) : "Inclus"}
              </Pill>
              {e.public ? (
                <Pill tone={e.prixPublic > 0 ? "warn" : "ok"}>
                  Public ·{" "}
                  {e.prixPublic > 0 ? fmtMoney(e.prixPublic) : "Gratuit"}
                </Pill>
              ) : null}
              <Pill
                icon={
                  e.public ? <Globe size={11} /> : <LockKeyhole size={11} />
                }
              >
                {e.public ? "Ouvert au public" : "Membres uniquement"}
              </Pill>
            </div>
            <h1 className="text-[clamp(22px,2.6vw,30px)] m-0">{e.titre}</h1>
            <div className="flex gap-x-5 gap-y-1.5 flex-wrap text-[13.5px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={15} />
                {fmtDate(e.date, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </span>
              {plageHoraire(e.debut, e.fin) ? (
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={15} /> {plageHoraire(e.debut, e.fin)}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={15} /> {e.lieu}
              </span>
            </div>
            <div className="flex gap-2.5 flex-wrap mt-auto pt-2">
              <ScannerQr eventId={e.id} termine={passe} />
              <Link
                href={`/admin/evenements/${e.id}/modifier`}
                className="btn-contour btn-contour-sm text-ink no-underline hover:bg-surface-2"
              >
                <Pencil size={14} /> Modifier
              </Link>
              {partage ? <BoutonPartage titre={partage.titre} message={partage.message} court={partage.court} url={partage.url} newsletter={`/admin/newsletter/nouvelle?annonce=${id}`} /> : null}
              <DeleteEventButton eventId={e.id} titre={e.titre} />
            </div>
          </div>
        </div>
      </Card>

      <Card className="px-6 py-5 mb-5">
        <div className="flex items-baseline justify-between gap-x-4 gap-y-1 flex-wrap">
          <p className="m-0 text-[15px] font-semibold text-muted">
            <b className="text-[26px] leading-none tracking-tight text-ink tabular-nums">
              {participants.length}
            </b>{" "}
            inscrit{participants.length > 1 ? "s" : ""} sur {e.cap} place
            {e.cap > 1 ? "s" : ""}
          </p>
          {e.cap > 0 ? (
            <span className="text-[13px] text-muted tabular-nums">
              {Math.round((participants.length / e.cap) * 100)} % de la salle
            </span>
          ) : null}
        </div>
        <div
          role="img"
          aria-label={`${participants.length} inscrits sur ${e.cap} places : ${parts
            .map((p) => `${p.n} ${p.libelle}`)
            .join(", ")}`}
          className="flex h-2.5 rounded-full overflow-hidden bg-surface-3 mt-3 mb-3.5"
        >
          {parts.map((p) =>
            p.n > 0 ? (
              <span
                key={p.cle}
                className={`block h-full ${p.couleur}`}
                style={{ width: `${(p.n / echelle) * 100}%` }}
              />
            ) : null,
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-muted">
          {parts.map((p) => (
            <Link
              key={p.cle}
              href={bascule(p.cle)}
              aria-current={vueListe && onglet === p.cle ? "true" : undefined}
              className="inline-flex items-center gap-2 text-muted no-underline hover:text-ink aria-[current]:text-ink aria-[current]:underline underline-offset-4"
            >
              <span aria-hidden className={`w-[9px] h-[9px] rounded-[3px] ${p.couleur}`} />
              <span>
                <b className="text-ink tabular-nums">{p.n}</b> {p.libelle}
              </span>
            </Link>
          ))}
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="w-[9px] h-[9px] rounded-[3px] bg-surface-3 inset-ring inset-ring-line" />
            {restantes === 0 ? (
              <b className="text-ink">Complet</b>
            ) : (
              <span>
                <b className="text-ink tabular-nums">{restantes}</b> place
                {restantes > 1 ? "s" : ""} restante{restantes > 1 ? "s" : ""}
              </span>
            )}
          </span>
          <span className="sm:ml-auto">
            <LienFleche href={bascule("tous")}>
              {vueListe && onglet === "tous"
                ? "Masquer la liste d’accueil"
                : "Voir la liste d’accueil"}
            </LienFleche>
          </span>
        </div>
      </Card>

      <Onglets
        actif={vueListe ? "inscrits" : vueRappel ? "rappel" : vueCourriel ? "courriel" : "presentation"}
        onglets={[
          { cle: "presentation", libelle: "Présentation", href: base },
          { cle: "inscrits", libelle: "Liste d’accueil", href: `${base}?vue=inscrits`, compte: participants.length },
          { cle: "rappel", libelle: "Rappels", href: `${base}?vue=rappel` },
          { cle: "courriel", libelle: "Courriel", href: `${base}?vue=courriel` },
        ]}
      />

      {vueRappel ? (
        <CourrielEvenement eventId={e.id} passe={passe} maintenant={maintenant(fuseau)} rappel={sp.rappel} />
      ) : vueCourriel ? (
        <CourrielsInscrits eventId={e.id} passe={passe} ecrire={sp.ecrire === "1"} lettreId={sp.lettre} confirmation={sp.confirmation === "1"} />
      ) : vueListe ? (
        <Card className="p-0 min-w-0">
          <div className="px-6 pt-5 flex items-end justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-[18px] m-0">Liste d’accueil</h2>
              <p className="text-[13px] text-muted m-0 mt-1">
                Pointez les arrivées le jour J, inscrivez les arrivées directes.
              </p>
            </div>
            <div className="flex gap-2 flex-wrap items-center">
              <ScannerQr eventId={e.id} termine={passe} />
              <a
                href={`/admin/evenements/${e.id}/export`}
                className="btn-contour btn-contour-sm text-ink no-underline hover:bg-surface-2"
              >
                <Download size={14} /> Exporter
              </a>
              <AddAttendeeButton
                eventId={e.id}
                retour={ici}
                membres={membres.map((m) => ({
                  id: m.id,
                  nom: m.nom,
                  contact: m.nom,
                  email: "",
                }))}
              />
              <Link
                href={base}
                aria-label="Fermer la liste d’accueil"
                title="Revenir à la présentation"
                className="w-9 h-9 rounded-[var(--radius-s)] border border-line text-muted flex items-center justify-center no-underline hover:text-ink hover:bg-surface-2"
              >
                <X size={16} />
              </Link>
            </div>
          </div>

          <div className="px-6 pt-4">
            <Onglets
              actif={onglet}
              onglets={ONGLETS.map((o) => ({
                cle: o.cle,
                libelle: o.libelle,
                href: lien(o.cle),
                compte:
                  o.cle === "tous"
                    ? participants.length
                    : compte(STATUT_ONGLET[o.cle]),
              }))}
            />
            <form action={base} className="relative max-w-[360px] mb-4">
              <input type="hidden" name="vue" value="inscrits" />
              {onglet !== "tous" ? (
                <input type="hidden" name="onglet" value={onglet} />
              ) : null}
              {par !== "10" ? (
                <input type="hidden" name="par" value={par} />
              ) : null}
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
              />
              <input
                type="search"
                name="q"
                defaultValue={recherche}
                placeholder="Nom, entreprise, e-mail…"
                aria-label="Rechercher un participant"
                className="w-full rounded-[var(--radius-s)] border border-line bg-surface text-ink pl-9 pr-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
              />
            </form>
          </div>

          {attentes.length ? (
            <ul className="list-none m-0 p-0 border-t border-line">
              {attentes.map((a) => {
                const n = a.personnes.length;
                const relance = `mailto:${a.email}?${new URLSearchParams({
                  subject: `Votre inscription à « ${e.titre} »`,
                  body: [
                    "Bonjour,",
                    "",
                    `Votre inscription à « ${e.titre} » (${n} participant${n > 1 ? "s" : ""}${a.montant ? `, ${fmtMoney(a.montant)}` : ""}) attend son règlement. Les détails sont ici : ${liensRelance.get(a.cle)}`,
                    "",
                    "Dès le règlement enregistré, les QR codes arrivent par e-mail.",
                    "",
                    "L’équipe de la Chambre",
                  ].join("\n"),
                })
                  .toString()
                  .replace(/\+/g, "%20")}`;
                return (
                  <li key={a.cle} className="flex items-center gap-3 px-6 py-3 border-b border-line last:border-b-0 flex-wrap sm:flex-nowrap">
                    <span className="min-w-0 flex-1 basis-[200px]">
                      {a.personnes.map((p) => (
                        <span key={p.id} className="flex items-center gap-1">
                          <span className="min-w-0 truncate text-[14px] font-semibold text-ink">{p.nom}</span>
                          {menu(p)}
                        </span>
                      ))}
                      <span className="block text-[12.5px] text-muted truncate">
                        {a.entreprise}
                        {a.email.includes("@") ? ` · ${a.email}` : ""}
                        {a.telephone ? ` · ${a.telephone}` : ""}
                      </span>
                      <span className="mt-1.5 flex flex-wrap gap-1.5">
                        {a.billets.length ? (
                          <Pill tone="muted" icon={<Ticket size={11} aria-hidden />}>{a.billets.join(", ")}</Pill>
                        ) : null}
                        {a.montant > 0 ? <Pill tone="warn" nu>{fmtMoney(a.montant)} à payer</Pill> : null}
                        <Pill tone="muted" icon={<Clock size={11} aria-hidden />}>
                          Inscrit le {new Date(a.depuis).toLocaleDateString("fr-FR", { timeZone: fuseau, day: "numeric", month: "short" })}
                        </Pill>
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      {a.email.includes("@") ? (
                        <a href={relance} aria-label={`Relancer ${a.personnes[0].nom} par e-mail`} className="btn-contour btn-contour-sm text-ink no-underline hover:bg-surface-2">
                          <Mail size={14} /> Relancer
                        </a>
                      ) : null}
                      <ValiderInscriptionButton attendeeId={a.personnes[0].id} eventId={e.id} nom={a.personnes[0].nom} retour={ici} />
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : onglet !== "a_valider" && visibles.length ? (
            <ul className="list-none m-0 p-0 border-t border-line">
              {visibles.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center gap-3 px-6 py-3 border-b border-line last:border-b-0 flex-wrap sm:flex-nowrap"
                >
                  <span className="min-w-0 flex-1 basis-[200px]">
                    <span className="block text-[14px] font-semibold text-ink truncate">
                      {p.nom}
                    </span>
                    <span className="block text-[12.5px] text-muted truncate">
                      {p.fonction ? `${p.fonction} · ` : ""}
                      {p.entreprise}
                      {p.email && p.email !== "—" ? ` · ${p.email}` : ""}
                      {p.telephone ? ` · ${p.telephone}` : ""}
                    </span>
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      <Pill tone={ORIGINES[p.origine].ton} icon={p.origine === "membre" ? <UserRound size={11} aria-hidden /> : p.origine === "public" ? <Globe size={11} aria-hidden /> : <UserPlus size={11} aria-hidden />}>{ORIGINES[p.origine].libelle}</Pill>
                      {p.billetNom ? (
                        <Pill tone="muted" icon={<Ticket size={11} aria-hidden />}>
                          {p.billetNom} · {prixBillet(p.montant)}
                        </Pill>
                      ) : null}
                      {p.montant > 0 ? (
                        p.statut === "a_valider" ? (
                          <Pill tone="warn" nu>À payer</Pill>
                        ) : (
                          <Pill tone="ok" nu icon={<Check size={11} aria-hidden />}>Payé</Pill>
                        )
                      ) : null}
                    </span>
                  </span>
                  <Pill tone={PASTILLES[p.statut].ton} nu>
                    {PASTILLES[p.statut].libelle}
                  </Pill>
                  <span className="flex items-center gap-1">
                    {p.statut === "a_valider" ? (
                      <ValiderInscriptionButton
                        attendeeId={p.id}
                        eventId={e.id}
                        nom={p.nom}
                        retour={ici}
                      />
                    ) : (
                      <AttendanceButton
                        attendeeId={p.id}
                        eventId={e.id}
                        statut={p.statut}
                        retour={ici}
                      />
                    )}
                    {menu(p)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Vide icone={<Users size={26} />}>
              {recherche
                ? `Personne ne correspond à « ${recherche} ».`
                : onglet === "presents"
                  ? "Personne n’a encore été pointé présent."
                  : "Aucun participant dans cette liste."}
            </Vide>
          )}

          {onglet !== "a_valider" && liste.length ? (
            <Pagination
              total={liste.length}
              page={page}
              pages={pages}
              taille={taille}
              par={par}
              versPage={(n) => adresse({ page: n })}
              versTaille={(t) => adresse({ par: t })}
            />
          ) : null}
        </Card>
      ) : (
        <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_400px] items-start">
          <Card className="p-0 divide-y divide-line min-w-0">
            <section className="px-6 py-5">
              <h2 className="m-0 mb-3 text-[17px]">Présentation</h2>
              <TexteEnrichi texte={e.desc} className="text-[14.3px] text-muted leading-[1.75]" />
              {e.pourQui ? (
                <>
                  <div className="surtitre text-faint mt-5 mb-1.5">
                    Public visé
                  </div>
                  <p className="m-0 text-[14px] text-ink leading-relaxed">
                    {e.pourQui}
                  </p>
                </>
              ) : null}
            </section>

            <section className="px-6 py-5">
              <h2 className="m-0 mb-3 text-[17px] flex items-baseline gap-2">
                Intervenants
                {e.intervenants?.length ? (
                  <span className="text-[12.6px] font-semibold text-faint">
                    {e.intervenants.length}
                  </span>
                ) : null}
              </h2>
              {e.intervenants?.length ? (
                <ListeIntervenants intervenants={e.intervenants} sobre />
              ) : (
                <p className="m-0 text-[13px] text-muted">
                  Aucun intervenant.{" "}
                  <Link
                    href={`/admin/evenements/${e.id}/modifier`}
                    className="text-accent font-semibold no-underline hover:underline"
                  >
                    En ajouter
                  </Link>
                </p>
              )}
            </section>
          </Card>

          <Card className="px-6 py-5 min-w-0">
            <h2 className="m-0 mb-3.5 text-[17px]">Programme</h2>
            {e.programme?.length ? (
              <ProgrammeEtapes etapes={e.programme} />
            ) : (
              <p className="m-0 text-[13px] text-muted">
                Aucun programme publié.{" "}
                <Link
                  href={`/admin/evenements/${e.id}/modifier`}
                  className="text-accent font-semibold no-underline hover:underline"
                >
                  L’ajouter
                </Link>
              </p>
            )}
          </Card>
        </div>
      )}
    </>
  );
}

function Pagination({
  total,
  page,
  pages,
  taille,
  par,
  versPage,
  versTaille,
}: {
  total: number;
  page: number;
  pages: number;
  taille: number;
  par: string;
  versPage: (n: number) => string;
  versTaille: (t: string) => string;
}) {
  const debut = (page - 1) * taille + 1;
  const fin = Math.min(page * taille, total);

  const numeros: (number | "…")[] = [];
  for (let n = 1; n <= pages; n++) {
    if (pages <= 7 || n === 1 || n === pages || Math.abs(n - page) <= 1) {
      numeros.push(n);
    } else if (numeros.at(-1) !== "…") {
      numeros.push("…");
    }
  }

  const bouton =
    "min-w-9 h-9 px-2.5 rounded-[var(--radius-s)] inline-flex items-center justify-center text-[13px] font-semibold no-underline tabular-nums";

  return (
    <div className="flex items-center justify-between gap-x-6 gap-y-3 flex-wrap px-6 py-4 border-t border-line">
      <div className="flex items-center gap-2.5 text-[13px] text-muted">
        Afficher
        <div className="inline-flex rounded-[var(--radius-s)] border border-line overflow-hidden">
          {TAILLES.map((t) => (
            <Link
              key={t.cle}
              href={versTaille(t.cle)}
              aria-current={t.cle === par ? "true" : undefined}
              className={`px-3 py-1.5 text-[13px] font-semibold no-underline border-l border-line first:border-l-0 ${
                t.cle === par
                  ? "bg-accent text-white"
                  : "text-ink hover:bg-surface-2"
              }`}
            >
              {t.libelle}
            </Link>
          ))}
        </div>
        lignes
      </div>

      <span className="text-[13px] text-muted tabular-nums">
        {debut}–{fin} sur {total}
      </span>

      {pages > 1 ? (
        <nav aria-label="Pages de la liste" className="flex items-center gap-1">
          {page > 1 ? (
            <Link
              href={versPage(page - 1)}
              aria-label="Page précédente"
              className={`${bouton} text-ink hover:bg-surface-2`}
            >
              <ChevronLeft size={16} />
            </Link>
          ) : null}
          {numeros.map((n, i) =>
            n === "…" ? (
              <span key={`e${i}`} className="px-1 text-faint">
                …
              </span>
            ) : (
              <Link
                key={n}
                href={versPage(n)}
                aria-current={n === page ? "page" : undefined}
                className={`${bouton} ${
                  n === page
                    ? "bg-accent text-white"
                    : "text-ink hover:bg-surface-2"
                }`}
              >
                {n}
              </Link>
            ),
          )}
          {page < pages ? (
            <Link
              href={versPage(page + 1)}
              aria-label="Page suivante"
              className={`${bouton} text-ink hover:bg-surface-2`}
            >
              <ChevronRight size={16} />
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
