import { TexteLie } from "@/components/TexteLie";
import type { EtapeProgramme } from "@/lib/types";

/** Le programme d'un événement en étapes numérotées, l'heure à droite. */
export function ProgrammeEtapes({
  etapes,
  pastille = "bg-navy",
}: {
  etapes: EtapeProgramme[];
  /** Fond des numéros (la page publique prend la couleur de la Chambre) */
  pastille?: string;
}) {
  return (
    <ol className="list-none m-0 p-0">
      {etapes.map((etape, i) => (
        <li
          key={i}
          className="relative grid grid-cols-[26px_minmax(0,1fr)] sm:grid-cols-[26px_minmax(0,1fr)_auto] gap-x-3 pb-4 last:pb-0"
        >
          {i < etapes.length - 1 ? (
            <span
              aria-hidden
              className="absolute left-3 top-[26px] bottom-0 w-0.5 bg-line"
            />
          ) : null}
          <span
            aria-hidden
            className={`relative w-[26px] h-[26px] rounded-full ${pastille} text-white text-[12px] font-bold grid place-items-center tabular-nums`}
          >
            {i + 1}
          </span>
          <span className="min-w-0 pt-[3px]">
            <span className="block text-[13.5px] font-semibold text-ink">
              {etape.titre}
            </span>
            {etape.detail ? (
              <span className="block text-[12.5px] text-muted">
                <TexteLie texte={etape.detail} />
              </span>
            ) : null}
          </span>
          <span className="col-start-2 sm:col-start-3 sm:row-start-1 font-[family-name:var(--font-mono)] text-[12px] text-muted whitespace-nowrap pt-0.5 sm:pt-[5px]">
            {etape.heure}
          </span>
        </li>
      ))}
    </ol>
  );
}
