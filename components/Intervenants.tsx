import Image from "next/image";
import { initials } from "@/lib/format";
import type { Intervenant } from "@/lib/types";

/** sobre : sans cadre autour de chaque personne, pour une liste posée dans une carte. */
export function ListeIntervenants({ intervenants, sobre = false }: { intervenants: Intervenant[]; sobre?: boolean }) {
  return (
    <ul className={`list-none m-0 p-0 grid grid-cols-1 sm:grid-cols-2 ${sobre ? "gap-x-6 gap-y-4" : "gap-3"}`}>
      {intervenants.map((p, i) => {
        const role = [p.fonction, p.entreprise].filter(Boolean).join(" · ");
        return (
          <li key={`${p.nom}-${i}`} className={`flex gap-3.5 items-start min-w-0 ${sobre ? "" : "rounded-[var(--radius-m)] border border-line bg-surface p-3.5"}`}>
            {p.photo ? (
              <Image
                src={p.photo}
                alt=""
                width={56}
                height={56}
                sizes="56px"
                className={`${sobre ? "w-11 h-11" : "w-14 h-14"} rounded-full object-cover shrink-0 border border-line`}
              />
            ) : (
              <span className={`rounded-full shrink-0 grid place-items-center font-bold ${sobre ? "w-11 h-11 bg-surface-3 text-muted text-[13.5px]" : "w-14 h-14 bg-navy text-white text-[16px]"}`}>
                {initials(p.nom)}
              </span>
            )}
            <div className="min-w-0">
              <div className="text-[14.5px] font-semibold text-ink">{p.nom}</div>
              {role ? <div className="text-[12.8px] text-muted">{role}</div> : null}
              {p.bio ? <p className="m-0 mt-1.5 text-[13px] text-muted leading-relaxed whitespace-pre-line">{p.bio}</p> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
