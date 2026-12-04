import type { ReactNode } from "react";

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

/** Carte d’un moyen de paiement en ligne : logo, nom, état ; actions en bas */
export function CartePasserelle({
  logo,
  nom,
  detail,
  statut,
  connecte = false,
  attenue = false,
  actions,
}: {
  logo: ReactNode;
  nom: string;
  detail: ReactNode;
  statut: ReactNode;
  connecte?: boolean;
  attenue?: boolean;
  actions?: ReactNode;
}) {
  return (
    <div className={`flex flex-col rounded-[var(--radius-m)] border bg-surface overflow-hidden ${connecte ? "border-success/40" : "border-line"}`}>
      <div className="flex items-start gap-3.5 p-5">
        <span className={attenue ? "grayscale opacity-55" : ""}>{logo}</span>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-[16px]">{nom}</h3>
          <p className="m-0 mt-1 text-[13px] text-muted truncate">{detail}</p>
        </div>
        <span className="shrink-0">{statut}</span>
      </div>
      {actions ? <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line bg-surface-2/70 px-5 py-3">{actions}</div> : null}
    </div>
  );
}
