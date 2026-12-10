import Link from "next/link";
import { Flag, Pencil, Plus, Send } from "lucide-react";
import type { ReactNode } from "react";
import { DelaisPaiement } from "@/components/admin/DelaisPaiement";
import { EnTeteAdmin } from "@/components/admin/ui";
import { Card, Saillant } from "@/components/ui";
import { basculerRappelMembre } from "@/lib/actions/rappels-membres";
import { estAdministrateur } from "@/lib/autorisations";
import { prisma } from "@/lib/db";
import { getDelais } from "@/lib/delais-chambre";
import { convertirRelancesAnciennes } from "@/lib/rappels-membres";
import { listeJours, type Declencheur } from "@/lib/rappels-membres-base";
import { getCurrentUser } from "@/lib/session";

type Rappel = { id: string; declencheur: string; jours: number[]; sujet: string; actif: boolean; envoyes: number };

const BLOCS: {
  declencheur: Declencheur;
  titre: string;
  phrase: string;
  icone: ReactNode;
  teinte: string;
  repere: string;
  quand: (jours: number[]) => string;
}[] = [
  {
    declencheur: "adhesion",
    titre: "Avant la date d’échéance",
    phrase: "On prévient le membre avant la fin de son adhésion, pour qu’il pense à renouveler.",
    icone: <CalendrierSouriant />,
    teinte: "text-accent",
    repere: "Fin de l’adhésion",
    quand: (j) => `${listeJours(j)} avant`,
  },
  {
    declencheur: "facture",
    titre: "Après la date d’échéance",
    phrase: "On écrit au membre quelques jours après sa facture. Dès qu’il paie, on arrête.",
    icone: <EnveloppeSouriante />,
    teinte: "text-bad",
    repere: "Facture envoyée",
    quand: (j) => `${listeJours(j)} après`,
  },
];

export default async function AdminRappels() {
  await convertirRelancesAnciennes();
  const [liste, delais, moi] = await Promise.all([
    prisma.rappelMembre.findMany({
      select: { id: true, declencheur: true, jours: true, sujet: true, actif: true, envoyes: true },
    }),
    getDelais(),
    getCurrentUser("admin"),
  ]);
  const rappels = liste.sort((a, b) => Math.min(...a.jours) - Math.min(...b.jours));

  return (
    <>
      <EnTeteAdmin surtitre="Finances" titre={<>Rappel pour les <Saillant>adhésions</Saillant> des membres</>}>
        Des courriels qui partent tout seuls, pour que vos membres n’oublient pas de payer.
      </EnTeteAdmin>

      <div className="grid gap-4 items-start lg:grid-cols-2">
        {BLOCS.map((b) => {
          const liste = rappels.filter((r) => r.declencheur === b.declencheur);
          const ordonnes = b.declencheur === "adhesion" ? [...liste].reverse() : liste;
          const nouveau = `/admin/rappels/nouveau?declencheur=${b.declencheur}`;
          return (
            <Card key={b.declencheur} className="p-6">
              <div className="flex items-start gap-3.5">
                <span className={`grid place-items-center w-12 h-12 shrink-0 ${b.teinte}`}>{b.icone}</span>
                <div className="min-w-0">
                  <h2 className="m-0 text-[18px] leading-snug">{b.titre}</h2>
                  <p className="m-0 mt-1 text-[13.5px] text-muted">{b.phrase}</p>
                </div>
              </div>

              <ol className="list-none m-0 mt-6 p-0 relative">
                <span aria-hidden className="absolute left-[11px] top-3 bottom-3 w-px bg-line" />
                {b.declencheur === "facture" ? <Repere texte={b.repere} /> : null}
                {ordonnes.length ? (
                  ordonnes.map((r) => <Etape key={r.id} rappel={r} quand={b.quand(r.jours)} />)
                ) : (
                  <li className="relative pl-9 py-3 text-[13.5px] text-muted">Aucun rappel pour l’instant.</li>
                )}
                {b.declencheur === "adhesion" ? <Repere texte={b.repere} /> : null}
              </ol>

              <Link href={nouveau} className="btn-contour btn-contour-sm text-ink no-underline mt-4">
                <Plus size={14} /> {liste.length ? "Ajouter un rappel" : "Créer le premier rappel"}
              </Link>
            </Card>
          );
        })}
      </div>

      <div className="mt-4">
        <DelaisPaiement delais={delais} gere={estAdministrateur(moi)} />
      </div>
    </>
  );
}

function Repere({ texte }: { texte: string }) {
  return (
    <li className="relative pl-9 py-2.5">
      <span aria-hidden className="absolute left-0 top-1/2 -translate-y-1/2 grid place-items-center w-[23px] h-[23px] rounded-full bg-surface-3 text-faint">
        <Flag size={12} />
      </span>
      <span className="text-[13px] font-semibold text-faint">{texte}</span>
    </li>
  );
}

function Etape({ rappel: r, quand }: { rappel: Rappel; quand: string }) {
  return (
    <li className="relative pl-9 py-2.5">
      <span
        aria-hidden
        className={`absolute left-0 top-[18px] grid place-items-center w-[23px] h-[23px] rounded-full ring-4 ring-surface ${r.actif ? "bg-success text-white" : "bg-surface-3 text-faint"}`}
      >
        <Send size={11} />
      </span>
      <div className="flex items-center gap-3 rounded-[var(--radius-s)] border border-line px-3.5 py-2.5 hover:border-faint">
        <Link href={`/admin/rappels/${r.id}`} className="min-w-0 flex-1 no-underline group">
          <span className={`block text-[14px] font-semibold group-hover:text-accent ${r.actif ? "text-ink" : "text-muted"}`}>{quand}</span>
          <span className="block text-[12.5px] text-muted truncate">
            {r.sujet}
            {r.envoyes ? ` · ${r.envoyes} envoyé${r.envoyes > 1 ? "s" : ""}` : ""}
          </span>
        </Link>
        <form action={basculerRappelMembre}>
          <input type="hidden" name="id" value={r.id} />
          <button
            type="submit"
            title={r.actif ? "Mettre en pause" : "Réactiver"}
            className={`rounded-full px-3 py-1 text-[12px] font-semibold border cursor-pointer ${r.actif ? "border-transparent bg-success-soft text-success-strong hover:bg-success-soft/70" : "border-line bg-surface text-muted hover:text-ink"}`}
          >
            {r.actif ? "Actif" : "En pause"}
          </button>
        </form>
        <Link
          href={`/admin/rappels/${r.id}`}
          aria-label={`Modifier le rappel ${quand}`}
          className="grid place-items-center w-8 h-8 rounded-[var(--radius-s)] text-muted hover:text-ink hover:bg-surface-2 no-underline"
        >
          <Pencil size={14} />
        </Link>
      </div>
    </li>
  );
}

function EnveloppeSouriante() {
  return (
    <svg width="38" height="38" viewBox="0 0 48 48" fill="none" aria-hidden>
      <rect x="5" y="13" width="34" height="26" rx="6" fill="#fff" stroke="currentColor" strokeWidth="2.4" />
      <path d="M7 16.5 22 27a3.5 3.5 0 0 0 4 0l11-8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="17" cy="32.5" r="1.4" fill="currentColor" />
      <circle cx="27" cy="32.5" r="1.4" fill="currentColor" />
      <path d="M19.5 35.2c1.6 1.3 3.4 1.3 5 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="38" cy="12" r="7.5" fill="#f5b301" stroke="#fff" strokeWidth="2" />
      <path d="M38 8.4v7.2M40 9.8c-.5-.6-1.2-.9-2-.9-1.2 0-2 .6-2 1.5 0 2 4 1 4 3 0 .9-.9 1.6-2.1 1.6-.9 0-1.6-.3-2.1-1" stroke="#7a4a00" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function CalendrierSouriant() {
  return (
    <svg width="38" height="38" viewBox="0 0 48 48" fill="none" aria-hidden>
      <rect x="6" y="10" width="32" height="30" rx="6" fill="#fff" stroke="currentColor" strokeWidth="2.4" />
      <path d="M6 18h32" stroke="currentColor" strokeWidth="2.4" />
      <path d="M14 6.5v7M30 6.5v7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="17" cy="26" r="1.4" fill="currentColor" />
      <circle cx="27" cy="26" r="1.4" fill="currentColor" />
      <path d="M18 31c2.3 2.2 5.7 2.2 8 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M38.5 44s-7-4.3-7-8.6a3.6 3.6 0 0 1 7-1.2 3.6 3.6 0 0 1 7 1.2c0 4.3-7 8.6-7 8.6Z" fill="#e5484d" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
