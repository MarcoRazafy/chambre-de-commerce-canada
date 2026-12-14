import { ChevronDown, Lock, RotateCcw, Users } from "lucide-react";
import { LIGNE_FORMULE } from "@/components/admin/grille-formules";
import { LigneFormule, NouvelleFormule } from "@/components/admin/LigneFormule";
import { Card } from "@/components/ui";
import { remettreFormuleAdhesion } from "@/lib/actions/formules";
import { fmtCotisation, libelleFormule, type Formule } from "@/lib/membership";

type Ligne = Formule & { active: boolean; membres: number };

const nbMembres = (n: number) => `${n} membre${n > 1 ? "s" : ""}`;

function Membres({ n }: { n: number }) {
  return (
    <span title={nbMembres(n)} className={`inline-flex items-center gap-1 text-[13px] tabular-nums ${n ? "text-ink" : "text-faint"}`}>
      <Users size={14} className="shrink-0 @min-[600px]:hidden" aria-hidden />
      <span aria-hidden>{n}</span>
      <span className="sr-only">{nbMembres(n)}</span>
    </span>
  );
}

export function ListeFormules({ formules, gere }: { formules: Ligne[]; gere: boolean }) {
  const actives = formules.filter((f) => f.active);
  const archivees = formules.filter((f) => !f.active);
  return (
    <Card className="@container p-0 overflow-hidden max-w-[960px]">
      {gere ? null : (
        <p className="m-0 flex items-center gap-2 px-3 @min-[600px]:px-5 py-2.5 border-b border-line text-[13px] text-muted">
          <Lock size={14} aria-hidden /> Réservé aux admins.
        </p>
      )}

      <div aria-hidden className={`${LIGNE_FORMULE} bg-surface-2 border-b border-line surtitre text-faint`}>
        <span>Type d’adhésion</span>
        <span className="@min-[600px]:hidden">·</span>
        <span>Montant par an</span>
        <span className="hidden @min-[600px]:block">Membres</span>
      </div>

      {actives.map((f, i) =>
        gere ? (
          <LigneFormule key={`${f.id}-${f.profil}-${f.montant}`} f={f} membres={f.membres} premiere={i === 0} derniere={i === actives.length - 1}>
            <Membres n={f.membres} />
          </LigneFormule>
        ) : (
          <div key={f.id} className={`${LIGNE_FORMULE} border-b border-line last:border-b-0 text-[13.6px]`}>
            <span className="w-full @min-[600px]:w-auto font-semibold text-ink">{libelleFormule(f)}</span>
            <span className="text-ink tabular-nums">{fmtCotisation(f)}</span>
            <Membres n={f.membres} />
          </div>
        ),
      )}

      {gere ? <NouvelleFormule /> : null}

      {archivees.length ? (
        <details className="group border-t border-line">
          <summary className="flex items-center gap-1.5 px-3 @min-[600px]:px-5 py-3 cursor-pointer text-[13px] font-semibold text-muted hover:text-ink list-none [&::-webkit-details-marker]:hidden">
            <ChevronDown size={15} className="transition-transform group-open:rotate-180" aria-hidden /> Archivées ({archivees.length})
          </summary>
          <ul className="m-0 p-0 list-none">
            {archivees.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-x-3 gap-y-2 flex-wrap border-t border-line px-3 @min-[600px]:px-5 py-2 text-[13.6px]">
                <span><span className="text-ink">{libelleFormule(f)}</span> <span className="text-muted">· {fmtCotisation(f)} · {nbMembres(f.membres)}</span></span>
                {gere ? (
                  <form action={remettreFormuleAdhesion}>
                    <input type="hidden" name="formuleId" value={f.id} />
                    <button type="submit" className="btn-contour btn-contour-sm text-ink hover:bg-surface-2"><RotateCcw size={14} aria-hidden /> Proposer de nouveau</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Card>
  );
}
