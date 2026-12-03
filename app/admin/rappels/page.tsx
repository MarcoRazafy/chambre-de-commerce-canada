import Link from "next/link";
import { CalendarClock, Flag, Pencil, Plus, Receipt, Send } from "lucide-react";
import type { ReactNode } from "react";
import { EnTeteAdmin } from "@/components/admin/ui";
import { Card, Saillant } from "@/components/ui";
import { basculerRappelMembre } from "@/lib/actions/rappels-membres";
import { prisma } from "@/lib/db";
import { convertirRelancesAnciennes } from "@/lib/rappels-membres";
import { listeJours, type Declencheur } from "@/lib/rappels-membres-base";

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
    declencheur: "facture",
    titre: "Facture pas encore payée",
    phrase: "On écrit au membre quelques jours après sa facture. Dès qu’il paie, on arrête.",
    icone: <Receipt size={20} />,
    teinte: "bg-bad-soft text-bad",
    repere: "Facture envoyée",
    quand: (j) => `${listeJours(j)} après`,
  },
  {
    declencheur: "adhesion",
    titre: "Adhésion bientôt terminée",
    phrase: "On prévient le membre avant la fin de son adhésion, pour qu’il pense à renouveler.",
    icone: <CalendarClock size={20} />,
    teinte: "bg-accent-soft text-accent",
    repere: "Fin de l’adhésion",
    quand: (j) => `${listeJours(j)} avant`,
  },
];

export default async function AdminRappels() {
  await convertirRelancesAnciennes();
  const rappels = (
    await prisma.rappelMembre.findMany({
      select: { id: true, declencheur: true, jours: true, sujet: true, actif: true, envoyes: true },
    })
  ).sort((a, b) => Math.min(...a.jours) - Math.min(...b.jours));

  return (
    <>
      <EnTeteAdmin surtitre="Finances" titre={<>Les <Saillant>rappels</Saillant></>}>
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
                <span className={`grid place-items-center w-11 h-11 rounded-xl shrink-0 ${b.teinte}`}>{b.icone}</span>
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
