import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { ImpressionAuto } from "@/components/forms/ImpressionAuto";
import { PrintButton } from "@/components/forms/PrintButton";
import { Pill } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { numerosPlateforme, type IdentitePlateforme } from "@/lib/identite-plateforme";
import { dureeDe, finPeriode, fmtDollars, fmtPourcent, payantsFacture } from "@/lib/plateforme";

type Destinataire = { nom: string; adresse?: string | null; email?: string | null; telephone?: string | null };

/** Facture ou avoir de la plateforme à une Chambre, prêt à imprimer (PDF par l'impression du navigateur) */
export function DocumentPlateforme({
  type,
  numero,
  emis,
  statut,
  retour,
  pdf,
  plateforme,
  chambre,
  logo,
  reference,
  lignes,
  montants,
  pied,
}: {
  type: "Facture" | "Avoir";
  numero: string;
  emis: string;
  statut: ReactNode;
  retour: { href: string; libelle: string };
  pdf: boolean;
  plateforme: IdentitePlateforme;
  chambre: Destinataire;
  logo: string | null;
  reference: { titre: string; texte: ReactNode };
  lignes: { libelle: ReactNode; montant: ReactNode }[];
  montants: { sousTotal: number; tauxTps: number; tps: number; tauxTvq: number; tvq: number; total: number };
  pied: string;
}) {
  const numeros = numerosPlateforme(plateforme);
  const ligne = "flex justify-between gap-4 py-1.5 tabular-nums";
  const gris = "text-[#5b6b7a]";
  const doux = "text-white/75";

  return (
    <>
      {pdf ? <ImpressionAuto /> : null}
      <div className="flex justify-between items-center gap-3 flex-wrap mb-4 print:hidden">
        <Link href={retour.href} className="inline-flex items-center gap-1 text-[13px] font-semibold text-muted no-underline hover:text-accent">
          <ChevronLeft size={15} /> {retour.libelle}
        </Link>
        <PrintButton />
      </div>

      <article className="bg-white text-[#16202b] border border-line rounded-[var(--radius-m)] shadow-[var(--shadow)] max-w-[820px] mx-auto print:border-0 print:shadow-none print:max-w-none print:rounded-none">
        <div
          className="sur-laterale rounded-t-[var(--radius-m)] print:rounded-none text-white [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
          style={{ background: "var(--laterale)" }}
        >
          <div className="px-8 sm:px-12 pt-10 pb-8 print:px-[16mm] print:pt-[14mm] flex flex-col gap-8">
            <header className="flex justify-between items-start gap-8 flex-wrap">
              <div>
                <div className={`text-[13px] uppercase tracking-[0.12em] font-semibold ${doux}`}>{type}</div>
                <div className="text-[26px] font-bold tabular-nums">{numero}</div>
                <div className={`text-[13.5px] ${doux}`}>{emis}</div>
                {statut ? <div className="mt-2">{statut}</div> : null}
              </div>
              <div className="text-right text-[13.5px] leading-relaxed">
                <div className="font-bold text-[15px]">{plateforme.nom}</div>
                {plateforme.raisonSociale && plateforme.raisonSociale !== plateforme.nom ? <div className={doux}>{plateforme.raisonSociale}</div> : null}
                {plateforme.adresse.split("\n").filter(Boolean).map((l, i) => <div key={i} className={doux}>{l}</div>)}
                {plateforme.courriel ? <div className={doux}>{plateforme.courriel}</div> : null}
                {plateforme.telephone ? <div className={doux}>{plateforme.telephone}</div> : null}
              </div>
            </header>
            <div>
              <div className={`text-[11.5px] uppercase tracking-[0.12em] font-semibold ${doux} mb-2`}>{type === "Avoir" ? "Au bénéfice de" : "Facturé à"}</div>
              {logo ? <Image src={logo} alt="" width={600} height={600} className="w-auto h-[48px] max-w-[180px] object-contain" unoptimized /> : null}
            </div>
          </div>
        </div>

        <div className="px-8 sm:px-12 pt-6 pb-10 print:px-[16mm] print:pb-[14mm] flex flex-col gap-8">
          <section className="grid gap-6 sm:grid-cols-2 text-[13.5px] leading-relaxed">
            <div>
              <div className="font-semibold">{chambre.nom}</div>
              {chambre.adresse ? <div className={gris}>{chambre.adresse}</div> : null}
              {chambre.email ? <div className={gris}>{chambre.email}</div> : null}
              {chambre.telephone ? <div className={gris}>{chambre.telephone}</div> : null}
            </div>
            <div className="sm:text-right">
              <div className={`text-[11.5px] uppercase tracking-[0.12em] font-semibold ${gris} mb-1`}>{reference.titre}</div>
              <div>{reference.texte}</div>
            </div>
          </section>

          <section>
            <div className={`grid grid-cols-[1fr_auto] gap-4 border-b-2 border-[#16202b] pb-2 text-[11.5px] uppercase tracking-[0.12em] font-semibold ${gris}`}>
              <span>Désignation</span><span>Montant</span>
            </div>
            <div className="text-[14px]">
              {lignes.map((l, i) => <div key={i} className={ligne}><span>{l.libelle}</span><span>{l.montant}</span></div>)}
              <div className={`${ligne} border-t border-[#e5eaf0] mt-1`}><span>Sous-total</span><span>{fmtDollars(montants.sousTotal)}</span></div>
              <div className={ligne}><span>TPS ({fmtPourcent(montants.tauxTps)})</span><span>{fmtDollars(montants.tps)}</span></div>
              <div className={ligne}><span>TVQ ({fmtPourcent(montants.tauxTvq)})</span><span>{fmtDollars(montants.tvq)}</span></div>
              <div className={`${ligne} border-t-2 border-[#16202b] mt-1 pt-2.5 text-[17px] font-bold`}>
                <span>{type === "Avoir" ? "Total crédité TTC" : "Total TTC"}</span><span>{fmtDollars(montants.total)}</span>
              </div>
            </div>
          </section>

          <footer className={`text-[12px] ${gris} border-t border-[#e5eaf0] pt-4 flex flex-col gap-1`}>
            <div>{pied}</div>
            {numeros.length ? <div>{plateforme.nom} · {numeros.join(" · ")}</div> : null}
          </footer>
        </div>
      </article>
    </>
  );
}

type Commun = { retour: { href: string; libelle: string }; pdf: boolean; plateforme: IdentitePlateforme; chambre: Destinataire; logo: string | null };
type Facture = {
  numero: string; date: Date; mois: number; forfait: number; utilisateurs: number; parUtilisateur: number;
  sousTotal: number; tauxTps: number; tps: number; tauxTvq: number; tvq: number; total: number;
  payeeLe: Date | null; annuleeLe: Date | null;
};
const jour = (d: Date) => fmtDate(d.toISOString().slice(0, 10));

export function DocumentFacture({ f, ...commun }: Commun & { f: Facture }) {
  const payants = payantsFacture(f);
  return (
    <DocumentPlateforme
      {...commun}
      type="Facture"
      numero={f.numero}
      emis={`Émise le ${jour(f.date)}`}
      statut={f.annuleeLe ? <Pill nu>Annulée</Pill> : f.payeeLe ? <Pill tone="ok" nu>✓ Payée</Pill> : <Pill tone="warn" nu>À régler</Pill>}
      reference={{
        titre: "Période",
        texte: f.mois === 1
          ? `Abonnement du mois, à partir du ${jour(f.date)}`
          : `Abonnement ${dureeDe(f.mois)}, du ${jour(f.date)} au ${fmtDate(finPeriode(f.date.toISOString().slice(0, 10), f.mois))}`,
      }}
      lignes={[
        { libelle: "Forfait Chambre", montant: fmtDollars(f.forfait) },
        ...(f.utilisateurs > payants ? [{ libelle: "Admin", montant: "Offert" }] : []),
        { libelle: `${payants} utilisateur${payants > 1 ? "s" : ""} × ${fmtDollars(f.parUtilisateur)}${f.mois > 1 ? ` × ${f.mois} mois` : ""}`, montant: fmtDollars(f.sousTotal - f.forfait) },
      ]}
      montants={f}
      pied={f.annuleeLe ? `Annulée le ${jour(f.annuleeLe)}.` : f.payeeLe ? `Réglée le ${jour(f.payeeLe)}. Merci.` : "Montants en dollars canadiens."}
    />
  );
}

export function DocumentAvoir({
  a,
  f,
  ...commun
}: Commun & {
  a: { numero: string; date: Date; motif: string; sousTotal: number; tps: number; tvq: number; total: number };
  f: { numero: string; date: Date; tauxTps: number; tauxTvq: number };
}) {
  return (
    <DocumentPlateforme
      {...commun}
      type="Avoir"
      numero={a.numero}
      emis={`Émis le ${jour(a.date)}`}
      statut={null}
      reference={{ titre: "Facture", texte: `${f.numero} du ${jour(f.date)}` }}
      lignes={[{ libelle: a.motif, montant: fmtDollars(a.sousTotal) }]}
      montants={{ ...a, tauxTps: f.tauxTps, tauxTvq: f.tauxTvq }}
      pied="Montants en dollars canadiens."
    />
  );
}
