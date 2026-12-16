import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui";

/** Bloc de réglages dans un panneau : un titre, puis ses champs */
export function Section({ id, titre, action, className = "", children }: { id: string; titre: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`min-w-0 rounded-[var(--radius-m)] border border-line bg-surface p-4 sm:p-5 flex flex-col gap-4 ${className}`}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h3 id={id} className="m-0 font-[family-name:var(--font-sans)] text-[13.5px] font-semibold text-ink">
          {titre}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Barre des actions, collée au bas du panneau */
export function PiedReglages({ children }: { children: ReactNode }) {
  return <div className="-mx-6 -mb-6 mt-1 flex items-center justify-end gap-2.5 flex-wrap border-t border-line bg-surface-2/70 px-6 py-3">{children}</div>;
}

/** Champ suivi d’une unité ou d’un domaine (« jours », « @entreprise.com ») */
export function AvecSuffixe({ suffixe, children }: { suffixe: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0">
      {children}
      <span className="flex items-center min-w-0 max-w-[60%] shrink-0 border border-l-0 border-line-champ bg-surface-2 rounded-r-[var(--radius-s)] px-3 text-[13.6px] text-muted">
        <span className="truncate">{suffixe}</span>
      </span>
    </div>
  );
}

export const AVANT_SUFFIXE = "min-w-0 flex-1 rounded-r-none";

/** Boutons des cartes de passerelle : action principale, lien externe, retrait */
export const BOUTON_PASSERELLE =
  "inline-flex min-h-10 w-fit cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-navy px-4 text-[13.5px] font-semibold text-white no-underline transition-colors hover:bg-navy-2 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-navy";
export const BOUTON_PASSERELLE_CLAIR =
  "inline-flex min-h-10 w-fit items-center justify-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink no-underline transition-colors hover:bg-surface-2";
export const LIEN_RETIRER = "inline-flex min-h-10 cursor-pointer items-center px-2 text-[13.5px] font-semibold text-bad hover:underline";

export type EtapePasserelle = { nom: string; detail?: string };

/** Carte d’un moyen de paiement en ligne : logo, nom, état, étapes de la connexion ; actions en bas */
export function CartePasserelle({
  logo,
  nom,
  detail,
  statut,
  etapes,
  faites,
  attenue = false,
  actions,
}: {
  logo: ReactNode;
  nom: string;
  detail: ReactNode;
  statut: ReactNode;
  etapes: EtapePasserelle[];
  /** Nombre d’étapes terminées : la suivante est celle à faire */
  faites: number;
  attenue?: boolean;
  actions?: ReactNode;
}) {
  return (
    <Card className="flex flex-col overflow-hidden border-t-[3px] border-t-navy">
      <div className="flex items-start gap-3.5 px-5 pt-5 pb-4">
        <span className={attenue ? "grayscale opacity-55" : ""}>{logo}</span>
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-[16px]">{nom}</h2>
          <p className="m-0 mt-0.5 text-[13px] text-muted truncate">{detail}</p>
        </div>
        <span className="shrink-0">{statut}</span>
      </div>
      <ol className="m-0 flex list-none flex-col px-5 pb-5">
        {etapes.map((etape, i) => {
          const faite = i < faites;
          const suivante = !attenue && i === faites;
          return (
            <li key={etape.nom} className={`relative flex items-center gap-3 py-[7px] text-[13.5px] ${faite ? "text-ink" : suivante ? "font-semibold text-ink" : "text-muted"}`}>
              {i > 0 ? <span aria-hidden className={`absolute left-[11px] -top-[9px] h-[18px] w-0.5 ${i <= faites ? "bg-success" : "bg-line"}`} /> : null}
              <span aria-hidden className={`relative z-[1] grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-bold ${faite ? "bg-success text-white" : suivante ? "bg-surface text-accent inset-ring-2 inset-ring-accent" : "bg-surface-3 text-muted"}`}>
                {faite ? <Check size={13} strokeWidth={3} /> : i + 1}
              </span>
              <span className="whitespace-nowrap">
                {etape.nom}
                {faite ? <span className="sr-only"> (fait)</span> : suivante ? <span className="sr-only"> (à faire)</span> : null}
              </span>
              {etape.detail ? <span className="ml-auto min-w-0 truncate text-[12.5px] font-normal text-muted">{etape.detail}</span> : null}
            </li>
          );
        })}
      </ol>
      {actions ? <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line bg-surface-2/70 px-5 py-3.5">{actions}</div> : null}
    </Card>
  );
}
