import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, Building2, CheckCircle2, Coins, Repeat, Wallet } from "lucide-react";
import { EnTeteAdmin, Panneau, Vide } from "@/components/admin/ui";
import { LogoChambre } from "@/components/gm/LogoChambre";
import { ColonnesRevenus, Ecart, fmtRond, JaugeEncaissement, MiniCourbe, RepartitionOffres, TuileStat } from "@/components/gm/StatsGM";
import { Saillant } from "@/components/ui";
import { fmtDateShort, today } from "@/lib/format";
import { exigerGM, tableauDeBordGM } from "@/lib/gm";
import { fmtDollars } from "@/lib/plateforme";

export const metadata: Metadata = { title: "Tableau de bord" };

const jour = (d: Date) => fmtDateShort(d.toISOString().slice(0, 10));
const fiche = (id: string) => `/gm/chambres/${encodeURIComponent(id)}`;
const JOUR_MOIS = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

function Rangee({ id, nom, logo, sous, valeur, note }: { id: string; nom: string; logo: string | null; sous: ReactNode; valeur: ReactNode; note: ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2.5 border-b border-line last:border-b-0">
      <LogoChambre nom={nom} logo={logo} taille={32} />
      <span className="min-w-0 flex-1">
        <Link href={fiche(id)} className="block truncate text-[13.5px] font-semibold text-ink no-underline hover:text-accent">{nom}</Link>
        <span className="block truncate text-[12.5px] text-muted">{sous}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-[13.5px] font-semibold text-ink tabular-nums">{valeur}</span>
        <span className="block text-[12px] text-muted tabular-nums">{note}</span>
      </span>
    </li>
  );
}

export default async function TableauDeBordGM() {
  const [t, gm] = await Promise.all([tableauDeBordGM(), exigerGM()]);
  const aujourdhui = today().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const versus = `vs 1–${JOUR_MOIS.format(t.encaisse.jusquAu)}`;
  const record = t.revenus.filter((r) => !r.enCours).reduce<(typeof t.revenus)[number] | null>((a, b) => (!a || b.total > a.total ? b : a), null);
  const croissance = `Chambres sur 12 mois : de ${t.croissance[0]} à ${t.croissance[t.croissance.length - 1]}`;

  return (
    <>
      <EnTeteAdmin surtitre={`Administrateur · ${aujourdhui}`} titre={<>Bonjour <Saillant>{gm.nom.split(" ")[0]}</Saillant>,</>} />

      <div className="cascade grid gap-3 sm:gap-4 mb-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        <TuileStat libelle="Revenu mensuel récurrent" valeur={fmtRond(t.recurrent)} unite="HT / mois" icone={<Repeat size={20} />} teinte="bleu">
          <span className="text-[12.5px] text-muted">
            {t.payantes} Chambre{t.payantes > 1 ? "s payantes" : " payante"} · {fmtRond(t.recurrent * 12)} par an
          </span>
        </TuileStat>

        <TuileStat libelle={`Encaissé en ${t.encaisse.mois}`} valeur={fmtRond(t.encaisse.actuel)} unite="HT" icone={<Coins size={20} />} teinte="vert">
          <div className="flex items-end justify-between gap-3">
            <Ecart valeur={t.encaisse.variation} texte={t.encaisse.variation === null ? `${versus} : ${fmtRond(t.encaisse.precedent)}` : versus} />
            <MiniCourbe points={t.revenus.map((r) => r.total)} libelle={record && record.total > 0 ? `Encaissé par mois sur 12 mois, au plus ${fmtRond(record.total)} en ${record.mois}` : "Rien encaissé sur 12 mois"} />
          </div>
        </TuileStat>

        <TuileStat libelle="Chambres actives" valeur={t.actives} unite={`sur ${t.total}`} icone={<Building2 size={20} />} teinte="degrade" href="/gm/chambres?statut=active">
          <div className="flex items-end justify-between gap-3">
            <Ecart valeur={t.nouvelles.length || null} nombre texte={t.nouvelles.length ? "en 30 jours" : "Aucune nouvelle en 30 jours"} />
            <MiniCourbe points={t.croissance} libelle={croissance} />
          </div>
        </TuileStat>

        <TuileStat libelle="À encaisser" valeur={fmtRond(t.aEncaisser)} unite="TTC" icone={<Wallet size={20} />} teinte="rouge" href={t.enRetard.length ? "/gm/chambres?statut=en_retard" : undefined}>
          {t.enRetardMontant > 0 ? (
            <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-accent-strong">
              <AlertTriangle size={14} aria-hidden /> {fmtRond(t.enRetardMontant)} en retard · {pluriel(t.enRetard.length, "Chambre")}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-success-strong">
              <CheckCircle2 size={14} aria-hidden /> Aucun retard
            </span>
          )}
          <JaugeEncaissement taux={t.taux} libelle="Encaissé sur 90 jours" />
        </TuileStat>
      </div>

      <div className="grid gap-4 items-stretch mb-4 lg:grid-cols-3">
        <Panneau titre="Revenus de l’abonnement" sousTitre="12 derniers mois · HT" teinte="bleu" className="lg:col-span-2 h-full">
          <ColonnesRevenus revenus={t.revenus} attendu={t.recurrent} />
        </Panneau>
        <Panneau titre="Offres" sousTitre={pluriel(t.actives, "Chambre") + " en service"} teinte="degrade" lien={{ href: "/gm/offres", libelle: "Gérer" }} className="h-full">
          {t.offres.length ? <RepartitionOffres offres={t.offres} /> : <Vide>Aucune Chambre en service</Vide>}
          <dl className="m-0 mt-5 pt-4 border-t border-line flex flex-col gap-2.5 text-[13px]">
            <div className="flex justify-between gap-3"><dt className="text-muted">Revenu moyen par Chambre payante</dt><dd className="m-0 font-semibold text-ink tabular-nums">{t.payantes ? fmtRond(t.recurrent / t.payantes) : "—"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Meilleur mois</dt><dd className="m-0 font-semibold text-ink tabular-nums">{record && record.total > 0 ? `${record.mois.charAt(0).toUpperCase()}${record.mois.slice(1)} · ${fmtRond(record.total)}` : "—"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Chambres suspendues</dt><dd className="m-0 font-semibold text-ink tabular-nums">{t.total - t.actives}</dd></div>
          </dl>
        </Panneau>
      </div>

      <div className="grid gap-4 items-stretch grid-cols-[minmax(0,1fr)] lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:order-last">
          <Panneau titre="En retard" teinte="rouge" lien={t.enRetard.length ? { href: "/gm/chambres?statut=en_retard", libelle: "Toutes" } : undefined}>
            {t.enRetard.length ? (
              <ul className="m-0 p-0 list-none">
                {t.enRetard.slice(0, 5).map((c) => (
                  <Rangee key={c.id} id={c.id} nom={c.nom} logo={c.logo} sous={c.offre.nom} valeur={fmtDollars(c.montant)} note={<span className="text-accent-strong">{c.jours} j de retard</span>} />
                ))}
              </ul>
            ) : <Vide icone={<CheckCircle2 size={22} />}>Aucun retard</Vide>}
          </Panneau>

          <Panneau titre="Nouvelles Chambres" teinte="degrade" className="flex-1">
            {t.nouvelles.length ? (
              <ul className="m-0 p-0 list-none">
                {t.nouvelles.slice(0, 5).map((c) => (
                  <Rangee key={c.id} id={c.id} nom={c.nom} logo={c.logo} sous={c.offre.nom} valeur={jour(c.creeLe)} note="créée" />
                ))}
              </ul>
            ) : <Vide>Aucune ces 30 derniers jours</Vide>}
          </Panneau>
        </div>

        <Panneau titre="Derniers paiements" teinte="vert" className="lg:col-span-2 h-full">
          {t.derniersPaiements.length ? (
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr className="border-b border-line text-left text-[12px] text-muted">
                  <th scope="col" className="pb-2 font-semibold">Chambre</th>
                  <th scope="col" className="pb-2 pl-6 font-semibold max-sm:hidden">Facture</th>
                  <th scope="col" className="pb-2 pl-6 font-semibold max-sm:hidden">Payée le</th>
                  <th scope="col" className="pb-2 pl-6 font-semibold text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {t.derniersPaiements.slice(0, 6).map((f) => (
                  <tr key={f.id} className="border-b border-line last:border-b-0">
                    <td className="py-2.5 w-full max-w-0">
                      <span className="flex items-center gap-3">
                        <LogoChambre nom={f.chambre.nom} logo={f.chambre.profil?.logo ?? null} taille={32} />
                        <span className="min-w-0">
                          <Link href={fiche(f.chambre.id)} className="block truncate font-semibold text-ink no-underline hover:text-accent">{f.chambre.nom}</Link>
                          <span className="block text-[12.5px] text-muted tabular-nums sm:hidden">{f.payeeLe ? jour(f.payeeLe) : ""}</span>
                        </span>
                      </span>
                    </td>
                    <td className="py-2.5 pl-6 text-muted tabular-nums whitespace-nowrap max-sm:hidden">{f.numero}</td>
                    <td className="py-2.5 pl-6 text-muted tabular-nums whitespace-nowrap max-sm:hidden">{f.payeeLe ? jour(f.payeeLe) : ""}</td>
                    <td className="py-2.5 pl-6 text-right font-semibold text-ink tabular-nums whitespace-nowrap">{fmtDollars(f.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Vide>Aucun paiement</Vide>}
        </Panneau>
      </div>
    </>
  );
}
