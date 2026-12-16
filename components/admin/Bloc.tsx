import { Children, type ReactNode } from "react";
import { Card } from "@/components/ui";

/** Carte du tableau de bord : un titre, un rappel à droite, puis un graphique ou un tableau. */
export function Bloc({ titre, droite, children }: { titre: ReactNode; droite?: ReactNode; children: ReactNode }) {
  return (
    <Card className="p-0 overflow-hidden flex flex-col min-w-0">
      <div className="flex items-center justify-between gap-3 flex-wrap px-6 pt-5 pb-3">
        <h2 className="text-[17px] m-0">{titre}</h2>
        {droite}
      </div>
      {children}
    </Card>
  );
}

/** Deux blocs côte à côte, l’étroit à gauche ; un bloc seul prend toute la largeur. */
export function Rangee({ children }: { children: ReactNode }) {
  const blocs = Children.toArray(children);
  if (!blocs.length) return null;
  return <div className={`grid gap-4 mb-5 grid-cols-[minmax(0,1fr)] ${blocs.length > 1 ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.62fr)]" : ""}`}>{blocs}</div>;
}

export const Periode = ({ children }: { children: ReactNode }) => (
  <span className="text-[12.5px] font-medium text-muted bg-surface-2 rounded-full px-3 py-1 whitespace-nowrap">{children}</span>
);

export function Tableau({ colonnes, children }: { colonnes: { nom: string; classe?: string }[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {colonnes.map((c) => (
              <th key={c.nom} scope="col" className={`${CELLULE} py-2.5 text-left text-[12.5px] font-medium text-muted bg-surface-2 ${c.classe ?? ""}`}>
                {c.nom}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr+tr]:border-t [&>tr+tr]:border-line [&>tr:hover]:bg-surface-2/60">{children}</tbody>
      </table>
    </div>
  );
}

const CELLULE = "px-3 first:pl-6 last:pr-6 whitespace-nowrap";
export const TD = `${CELLULE} py-3 text-[14px] text-ink align-middle`;
/** Cellule qui prend la place restante et coupe son texte. */
export const TD_LARGE = `${TD} max-w-0 w-full truncate`;
export const SECOND = "block text-[12.5px] text-muted truncate";
export const PUCE = "inline-flex items-center h-8 px-3.5 rounded-full bg-navy-soft text-navy text-[12.5px] font-semibold no-underline whitespace-nowrap hover:bg-surface-3 transition-colors";
