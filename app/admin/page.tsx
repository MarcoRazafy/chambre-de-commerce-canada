import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, MessageSquare, UserPlus, Users, Wallet } from "lucide-react";
import { Compteur, EnTeteAdmin, Jauge, LienFleche, Vide } from "@/components/admin/ui";
import { Bloc, Periode, PUCE, Rangee, SECOND, Tableau, TD, TD_LARGE } from "@/components/admin/Bloc";
import { BarresMois, Courbes, Legende, type Serie } from "@/components/admin/Graphiques";
import { ilYa } from "@/components/admin/LigneJournal";
import { AddMemberButton } from "@/components/forms/membre/Adhesion";
import { Pastille } from "@/components/messagerie/outils";
import { Saillant, StatusPill } from "@/components/ui";
import { initialesDe } from "@/lib/avatars";
import { fmtDate, isPast, today } from "@/lib/format";
import { actionJournal, lienJournal } from "@/lib/journal";
import { fmtMontant, libelleFormule } from "@/lib/membership";
import { getEvents } from "@/lib/requetes/evenements";
import { getInvoices } from "@/lib/requetes/paiements";
import { getMemberStats } from "@/lib/requetes/membres";
import { getUnreadTotal } from "@/lib/requetes/messagerie";
import { getTendances } from "@/lib/requetes/tendances";
import {
  getDemandesAchat,
  getFinancesAnnee,
  getJournal,
  getPortraits,
  getRepartitionFormules,
} from "@/lib/queries-admin";
import { getCurrentUser } from "@/lib/session";
import { derniersMessagesMembres } from "@/lib/support";
import { getFormules } from "@/lib/formules";
import { type Fonction } from "@/lib/fonctions-plateforme";
import { offreDeLaChambre } from "@/lib/offre-chambre";

const pluriel = (n: number, mot: string) => `${n.toLocaleString("fr-FR")} ${mot}${n > 1 ? "s" : ""}`;
const total = (l: number[]) => l.reduce((a, b) => a + b, 0);

export default async function TableauDeBord() {
  const user = await getCurrentUser("admin");
  const annee = today().getFullYear();

  const [
    stats,
    messages,
    events,
    factures,
    finances,
    formules,
    journal,
    nonLus,
    achats,
    formulesChambre,
    offre,
    tendances,
  ] = await Promise.all([
    getMemberStats(),
    derniersMessagesMembres(user.id),
    getEvents(),
    getInvoices(),
    getFinancesAnnee(annee),
    getRepartitionFormules(),
    getJournal({ limite: 5 }),
    getUnreadTotal(user.id),
    getDemandesAchat(5),
    getFormules(),
    offreDeLaChambre(),
    getTendances(),
  ]);

  const aVenir = events.filter((e) => !isPast(e.date)).slice(0, 5);
  const derniers = factures.slice(0, 5);
  const adherents = formules.reduce((n, f) => n + f.n, 0);
  const ouverte = (f: Fonction) => !offre || offre.fonctions.includes(f);

  const portraits = await getPortraits(achats.map((a) => a.acteur));
  const { encaissements, annee: douzeMois } = tendances;
  const series: Serie[] = [
    ...(ouverte("evenements") ? [{ nom: "Inscriptions aux événements", valeurs: douzeMois.inscriptions, trait: "stroke-success", puce: "bg-success", tirets: "6 4" }] : []),
    { nom: "Demandes d’adhésion", valeurs: douzeMois.demandes, trait: "stroke-[#d99a00]", puce: "bg-[#d99a00]", tirets: "2 4" },
    { nom: "Nouveaux membres", valeurs: douzeMois.membres, trait: "stroke-accent", puce: "bg-accent", tirets: "10 4" },
  ];

  const aujourdhui = today().toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <>
      <EnTeteAdmin
        surtitre={`Back-office · ${aujourdhui}`}
        titre={
          <>
            Bonjour <Saillant>{user.nom.split(" ")[0]}</Saillant>,
          </>
        }
        actions={<AddMemberButton formules={formulesChambre} />}
      />

      <div className="cascade grid gap-3 sm:gap-4 mb-5 grid-cols-2 xl:grid-cols-4">
        <Compteur
          icone={<Users size={22} />}
          teinte="vert"
          libelle="Membres à jour"
          valeur={stats.aJour}
          detail={`sur ${stats.total} adhérents`}
          href="/admin/membres?statut=a_jour"
        />
        <Compteur
          icone={<UserPlus size={22} />}
          teinte="bleu"
          libelle="Demandes à examiner"
          valeur={stats.candidatures}
          detail={`${stats.enAttente} en attente de paiement`}
          href="/admin/membres?statut=candidature"
        />
        <Compteur
          icone={<Wallet size={22} />}
          teinte="rouge"
          libelle="Cotisations en retard"
          valeur={stats.enRetard}
          detail="à relancer"
          href="/admin/membres?statut=en_retard"
        />
        <Compteur
          icone={<CheckCircle2 size={22} />}
          teinte="vert"
          libelle={`Encaissé en ${annee}`}
          valeur={
            <span className="text-[22px]">
              {fmtMontant(finances.encaisse.CAD, "CAD")}
            </span>
          }
          detail={
            finances.encaisse.MGA
              ? `+ ${fmtMontant(finances.encaisse.MGA, "MGA")} (anciennes factures)`
              : `${finances.factures} facture${finances.factures > 1 ? "s" : ""} émise${finances.factures > 1 ? "s" : ""}`
          }
          href={`/admin/paiements?annee=${annee}`}
        />
      </div>

      <div className="entree-tableau">
      <Rangee>
        <Bloc titre="Encaissements" droite={<Periode>6 derniers mois</Periode>}>
          <div className="px-6">
            <Legende series={[{ nom: "Montant encaissé par mois", puce: "bg-accent" }]} />
          </div>
          <div className="px-4 pt-4 pb-4">
            <BarresMois
              mois={encaissements.mois}
              valeurs={encaissements.valeurs}
              format={(v) => fmtMontant(v, "CAD")}
              resume={`Encaissements des six derniers mois : ${encaissements.mois.map((m, i) => `${m.libelle} ${fmtMontant(encaissements.valeurs[i], "CAD")}`).join(", ")}.`}
            />
          </div>
        </Bloc>

        <Bloc titre="Tendance" droite={<Periode>12 derniers mois</Periode>}>
          <div className="px-6">
            <Legende series={series} />
          </div>
          <div className="px-4 pt-4 pb-4 overflow-x-auto">
            <Courbes
              mois={douzeMois.mois}
              series={series}
              resume={`Sur douze mois : ${series.map((x) => `${x.nom.toLowerCase()} ${total(x.valeurs)}`).join(", ")}.`}
            />
          </div>
        </Bloc>
      </Rangee>

      <Rangee>
        {ouverte("evenements") ? (
          <Bloc titre="Prochains événements" droite={<LienFleche href="/admin/evenements">Gérer le programme</LienFleche>}>
            {aVenir.length ? (
              <Tableau colonnes={[{ nom: "Titre" }, { nom: "Inscrits" }, { nom: "Date" }]}>
                {aVenir.map((e) => {
                  const complet = e.inscrits >= e.cap;
                  return (
                    <tr key={e.id}>
                      <td className={TD_LARGE}>
                        <Link href={`/admin/evenements/${e.id}`} className="text-ink no-underline hover:text-accent">
                          {e.titre}
                        </Link>
                        <span className={SECOND}>
                          {e.lieu} · {e.format}
                        </span>
                      </td>
                      <td className={`${TD} tabular-nums font-medium ${complet ? "text-accent" : e.inscrits ? "text-success" : "text-muted"}`}>
                        {e.inscrits} / {e.cap}
                      </td>
                      <td className={`${TD} text-muted`}>{fmtDate(e.date, { day: "numeric", month: "short" })}</td>
                    </tr>
                  );
                })}
              </Tableau>
            ) : (
              <Vide icone={<CalendarDays size={26} />}>Aucun événement programmé.</Vide>
            )}
          </Bloc>
        ) : null}

        {ouverte("messagerie") ? (
          <Bloc
            titre="Derniers messages"
            droite={
              <span className="flex items-center gap-3">
                {nonLus ? <span className="text-[11.5px] font-bold px-2.5 py-0.5 rounded-full bg-accent text-white whitespace-nowrap">{pluriel(nonLus, "non lu")}</span> : null}
                <LienFleche href="/admin/messagerie">Toute la messagerie</LienFleche>
              </span>
            }
          >
            {messages.length ? (
              <Tableau colonnes={[{ nom: "Auteur" }, { nom: "Aperçu du message" }, { nom: "Date", classe: "max-sm:hidden" }, { nom: "Action", classe: "max-sm:hidden" }]}>
                {messages.slice(0, 5).map((m) => {
                  const lignes = m.texte.split("\n").filter(Boolean);
                  const apercu = lignes.join(" ") || (m.pieces ? `${m.pieces} pièce${m.pieces > 1 ? "s" : ""} jointe${m.pieces > 1 ? "s" : ""}` : "");
                  const lien = `/admin/messagerie?t=${m.threadId}#msg-${m.id}`;
                  return (
                    <tr key={m.id}>
                      <td className={TD}>
                        <span className="flex items-center gap-3 max-w-[160px] sm:max-w-[230px]">
                          <Pastille src={m.avatar} alt="" initiales={m.init} taille={34} className="bg-accent-soft text-accent-strong" />
                          <span className="min-w-0">
                            <span className={`block truncate ${m.nonLu ? "font-semibold" : ""}`}>{m.auteur}</span>
                            {m.entreprise ? <span className={SECOND}>{m.entreprise}</span> : null}
                          </span>
                        </span>
                      </td>
                      <td className={`${TD_LARGE} ${m.nonLu ? "font-semibold" : ""}`}>
                        <Link href={lien} className="text-ink no-underline hover:text-accent">
                          « {apercu} »
                        </Link>
                      </td>
                      <td className={`${TD} text-muted max-sm:hidden`}>{ilYa(m.le)}</td>
                      <td className={`${TD} max-sm:hidden`}>
                        <Link href={lien} className={PUCE}>
                          Répondre
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </Tableau>
            ) : (
              <Vide icone={<MessageSquare size={26} />}>Aucun message de membre pour l’instant.</Vide>
            )}
          </Bloc>
        ) : null}
      </Rangee>

      <Rangee>
        <Bloc titre="Derniers paiements" droite={<LienFleche href="/admin/paiements">Toutes les factures</LienFleche>}>
          {derniers.length ? (
            <Tableau colonnes={[{ nom: "Membre" }, { nom: "Statut" }, { nom: "Montant", classe: "text-right" }]}>
              {derniers.map((f) => (
                <tr key={f.id}>
                  <td className={TD_LARGE}>
                    {f.membreId ? (
                      <Link href={`/admin/membres/${f.membreId}`} className="text-ink no-underline hover:text-accent">
                        {f.membre}
                      </Link>
                    ) : (
                      <>
                        {f.membre}
                        <span className="text-faint"> · supprimé</span>
                      </>
                    )}
                    <span className={SECOND}>
                      <Link href={`/admin/paiements/${f.id}`} className="font-[family-name:var(--font-mono)] text-muted no-underline hover:text-accent">
                        {f.numero}
                      </Link>{" "}
                      · {fmtDate(f.date, { day: "numeric", month: "short" })}
                    </span>
                  </td>
                  <td className={TD}>
                    <StatusPill status={f.statut} />
                  </td>
                  <td className={`${TD} text-right tabular-nums font-semibold`}>{fmtMontant(f.montant, f.devise)}</td>
                </tr>
              ))}
            </Tableau>
          ) : (
            <Vide icone={<Wallet size={26} />}>Aucune facture émise.</Vide>
          )}
        </Bloc>

        <Bloc titre="Activité récente" droite={<LienFleche href="/admin/journal">Tout le journal</LienFleche>}>
          {journal.entrees.length ? (
            <Tableau colonnes={[{ nom: "Opération" }, { nom: "Détail", classe: "max-sm:hidden" }, { nom: "Date", classe: "max-sm:hidden" }, { nom: "Action" }]}>
              {journal.entrees.map((e) => {
                const lien = lienJournal(e.action, e.entite, e.entiteId);
                return (
                  <tr key={e.id}>
                    <td className={`${TD} truncate max-sm:max-w-0 max-sm:w-full sm:max-w-[220px]`}>
                      {actionJournal(e.action).libelle}
                      {e.detail ? <span className={`${SECOND} sm:hidden`}>{e.detail}</span> : null}
                    </td>
                    <td className={`${TD_LARGE} text-muted max-sm:hidden`} title={e.detail ?? undefined}>
                      {e.detail}
                    </td>
                    <td className={`${TD} text-muted max-sm:hidden`}>{ilYa(e.date)}</td>
                    <td className={TD}>
                      {lien ? (
                        <Link href={lien} className={PUCE}>
                          Voir
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </Tableau>
          ) : (
            <Vide>Aucune opération enregistrée pour l’instant.</Vide>
          )}
        </Bloc>
      </Rangee>

      <Rangee>
        <Bloc titre="Répartition des adhérents" droite={<Periode>{pluriel(adherents, "adhésion")}</Periode>}>
          {formules.length ? null : <Vide icone={<Users size={26} />}>Aucune adhésion pour l’instant.</Vide>}
          <div className={`flex flex-col gap-3.5 px-6 pt-2 pb-6 ${formules.length ? "" : "hidden"}`}>
            {formules.map((f) => (
              <div key={f.formule.id}>
                <div className="flex items-baseline justify-between gap-3 text-[13.5px] mb-1.5">
                  <span className="text-ink">{libelleFormule(f.formule)}</span>
                  <span className="text-muted tabular-nums shrink-0">{f.n}</span>
                </div>
                <Jauge valeur={f.n} max={adherents} teinte={f.formule.devise === "CAD" ? "bleu" : "vert"} />
              </div>
            ))}
          </div>
        </Bloc>

        {ouverte("ressources") ? (
          <Bloc titre="Demandes d’achat" droite={<LienFleche href="/admin/ressources">Gérer les ressources</LienFleche>}>
            {achats.length ? (
              <Tableau colonnes={[{ nom: "Ressource demandée" }, { nom: "Membre" }, { nom: "Date", classe: "max-sm:hidden" }]}>
                {achats.map((a) => (
                  <tr key={a.id}>
                    <td className={TD_LARGE} title={a.detail ?? undefined}>
                      {a.detail}
                    </td>
                    <td className={TD}>
                      <span className="flex items-center gap-3 max-w-[150px] sm:max-w-[230px]">
                        <Pastille src={portraits.get(a.acteur)} alt="" initiales={initialesDe(a.acteur)} taille={30} className="bg-navy-soft text-navy" />
                        <span className="min-w-0 truncate">{a.acteur}</span>
                      </span>
                    </td>
                    <td className={`${TD} text-muted max-sm:hidden`}>{ilYa(a.date)}</td>
                  </tr>
                ))}
              </Tableau>
            ) : (
              <Vide>Aucune demande pour l’instant.</Vide>
            )}
          </Bloc>
        ) : null}
      </Rangee>

      <div className="text-center">
        <Link href="/membre" className="inline-flex items-center justify-center gap-2 text-[13px] font-semibold text-muted no-underline hover:text-accent">
          Voir l’espace comme un membre <ArrowRight size={14} />
        </Link>
      </div>
      </div>
    </>
  );
}
