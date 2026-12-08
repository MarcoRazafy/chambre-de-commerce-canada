import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui";
import { TEINTES, type Teinte } from "@/components/admin/ui";
import { fmtDollars } from "@/lib/plateforme";
import { graduations } from "@/lib/stats-gm";

const DOLLARS_RONDS = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
export const fmtRond = (n: number) => DOLLARS_RONDS.format(n);
const fmtAxe = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)} k$` : fmtRond(n));

/** Mois clos : bleu nuit de la marque ; mois en cours : même teinte, un cran plus clair (palette validée sur fond blanc) */
const BARRE = "bg-navy";
const BARRE_EN_COURS = "bg-[#6f89b8]";

export function TuileStat({
  libelle,
  valeur,
  unite,
  icone,
  teinte,
  href,
  children,
}: {
  libelle: string;
  valeur: ReactNode;
  unite?: string;
  icone: ReactNode;
  teinte: Teinte;
  href?: string;
  children?: ReactNode;
}) {
  const corps = (
    <Card className={`tuile-hote carte-filet ${href ? "" : "filet-fixe"} ${TEINTES[teinte].filet} p-4 sm:p-5 h-full flex flex-col gap-3`}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] text-muted pt-1">{libelle}</span>
        <span className={`tuile tuile-sm ${TEINTES[teinte].tuile}`}>{icone}</span>
      </div>
      <div className="flex items-baseline gap-1.5 flex-wrap -mt-1">
        <span className="titre text-[26px] sm:text-[30px] leading-none text-ink">{valeur}</span>
        {unite ? <span className="text-[12.5px] text-muted">{unite}</span> : null}
      </div>
      {children ? <div className="mt-auto flex flex-col gap-2.5">{children}</div> : null}
    </Card>
  );
  return href ? <Link href={href} className="no-underline block h-full">{corps}</Link> : corps;
}

/** Variation signée (relative, ou en nombre) ; la hausse est bonne */
export function Ecart({ valeur, texte, nombre = false }: { valeur: number | null; texte: string; nombre?: boolean }) {
  if (valeur === null) return <span className="text-[12.5px] text-muted">{texte}</span>;
  const pct = nombre ? valeur : Math.round(valeur * 100);
  const sens = pct > 0 ? "hausse" : pct < 0 ? "baisse" : "stable";
  const Icone = sens === "hausse" ? ArrowUpRight : sens === "baisse" ? ArrowDownRight : ArrowRight;
  const ton = { hausse: "bg-success-soft text-success-strong", baisse: "bg-accent-soft text-accent-strong", stable: "bg-surface-2 text-muted" }[sens];
  return (
    <span className="flex items-center gap-2 flex-wrap text-[12.5px]">
      <span className={`inline-flex items-center gap-0.5 rounded-full pl-1 pr-2 py-0.5 font-semibold tabular-nums ${ton}`}>
        <Icone size={14} aria-hidden />
        <span className="sr-only">{sens === "stable" ? "Stable" : `En ${sens} de`}</span>
        {pct > 0 ? "+" : pct < 0 ? "−" : ""}{Math.abs(pct)}{nombre ? "" : " %"}
      </span>
      <span className="text-muted">{texte}</span>
    </span>
  );
}

/** Évolution sur la période, en gris discret ; le dernier point en bleu nuit */
export function MiniCourbe({ points, libelle }: { points: number[]; libelle: string }) {
  const l = 120;
  const h = 34;
  const marge = 5;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const ecart = max - min;
  const xy = points.map((v, i) => [
    marge + (i * (l - 2 * marge)) / Math.max(1, points.length - 1),
    ecart > 0 ? h - marge - ((v - min) / ecart) * (h - 2 * marge) : h / 2,
  ]);
  const ligne = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const [fx, fy] = xy[xy.length - 1];
  return (
    <svg viewBox={`0 0 ${l} ${h}`} width={l} height={h} role="img" aria-label={libelle} className="block shrink-0 overflow-visible">
      <path d={`${ligne} L${fx.toFixed(1)} ${h} L${marge} ${h} Z`} className="fill-faint/10" />
      <path d={ligne} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-faint" />
      <circle cx={fx} cy={fy} r={4} strokeWidth={2} className="fill-navy stroke-surface" />
    </svg>
  );
}

/** Part encaissée, colorée selon l'état ; le pourcentage est toujours écrit */
export function JaugeEncaissement({ taux, libelle }: { taux: number | null; libelle: string }) {
  if (taux === null) return null;
  const pct = Math.round(taux * 100);
  const ton = taux >= 0.9 ? ["bg-success-soft", "bg-success"] : taux >= 0.75 ? ["bg-warn-soft", "bg-warn"] : ["bg-accent-soft", "bg-accent"];
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
        <span className="text-muted">{libelle}</span>
        <span className="font-semibold text-ink tabular-nums">{pct} %</span>
      </div>
      <div role="meter" aria-label={libelle} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className={`mt-1.5 h-2 rounded-full overflow-hidden ${ton[0]}`}>
        <div className={`h-full rounded-full ${ton[1]}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

type Mois = { mois: string; total: number; enCours: boolean };

/** Colonnes des revenus mensuels et ligne de l'attendu ; chaque mois donne sa valeur au survol, au clavier et aux lecteurs d'écran */
export function ColonnesRevenus({ revenus, attendu }: { revenus: Mois[]; attendu: number }) {
  const ticks = graduations(Math.max(attendu, ...revenus.map((r) => r.total)));
  const max = ticks[ticks.length - 1];
  const haut = (v: number) => `${(v / max) * 100}%`;
  const clos = revenus.filter((r) => !r.enCours);
  const record = clos.length ? clos.reduce((a, b) => (b.total > a.total ? b : a)) : null;
  const nom = (r: Mois) => r.mois.charAt(0).toUpperCase() + r.mois.slice(1);
  const colonnes = { gridTemplateColumns: `repeat(${revenus.length}, minmax(0, 1fr))` };

  return (
    <figure className="m-0">
      <ul className="m-0 mb-4 p-0 list-none flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px] text-muted">
        <li className="flex items-center gap-2"><span aria-hidden className={`w-2.5 h-2.5 rounded-[3px] ${BARRE}`} />Encaissé</li>
        <li className="flex items-center gap-2"><span aria-hidden className={`w-2.5 h-2.5 rounded-[3px] ${BARRE_EN_COURS}`} />Mois en cours</li>
        {attendu > 0 ? (
          <li className="flex items-center gap-2"><span aria-hidden className="w-4 border-t-2 border-dashed border-ink/55" />Attendu par mois · <b className="text-ink font-semibold tabular-nums">{fmtRond(attendu)}</b></li>
        ) : null}
      </ul>

      <div className="flex gap-2">
        <div className="relative w-[46px] shrink-0 h-[220px]" aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 translate-y-1/2 text-[11.5px] text-faint tabular-nums whitespace-nowrap" style={{ bottom: haut(t) }}>{fmtAxe(t)}</span>
          ))}
        </div>
        <div className="relative flex-1 h-[220px]">
          {ticks.map((t) => (
            <div key={t} aria-hidden className={`absolute inset-x-0 h-px ${t === 0 ? "bg-line-champ" : "bg-line"}`} style={{ bottom: haut(t) }} />
          ))}
          {attendu > 0 ? <div aria-hidden className="absolute inset-x-0 border-t-2 border-dashed border-ink/55 z-[1] pointer-events-none" style={{ bottom: haut(attendu) }} /> : null}
          <div className="absolute inset-0 grid" style={colonnes} role="group" aria-label="Revenus de l’abonnement par mois, hors taxes">
            {revenus.map((r, i) => {
              const bord = i < 2 ? "left-0" : i > revenus.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2";
              const etiquette = r.total > 0 && (r.enCours || r === record);
              return (
                <div
                  key={r.mois + i}
                  role="img"
                  tabIndex={0}
                  aria-label={`${nom(r)}${r.enCours ? " (en cours)" : ""} : ${fmtDollars(r.total)}`}
                  className="group relative flex justify-center items-end h-full rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                >
                  <span className="absolute inset-x-0.5 inset-y-0 rounded-md bg-surface-2 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity" />
                  <span
                    className={`relative w-[62%] max-w-[24px] rounded-t-[4px] ${r.enCours ? BARRE_EN_COURS : BARRE} ${r.total > 0 ? "min-h-[2px]" : ""}`}
                    style={{ height: haut(r.total) }}
                  />
                  {etiquette ? (
                    <span className="absolute pb-1.5 text-[11.5px] font-semibold text-ink tabular-nums whitespace-nowrap group-hover:opacity-0 group-focus-visible:opacity-0" style={{ bottom: haut(r.total) }}>
                      {fmtAxe(r.total)}
                    </span>
                  ) : null}
                  <span
                    className={`absolute z-10 ${bord} mb-2 pointer-events-none rounded-lg bg-surface px-3 py-2 shadow-[var(--shadow)] border border-line text-left whitespace-nowrap opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 transition duration-150 motion-reduce:transition-none`}
                    style={{ bottom: haut(r.total) }}
                  >
                    <b className="block text-[14px] text-ink tabular-nums">{fmtDollars(r.total)}</b>
                    <span className="block text-[12px] text-muted">{nom(r)}{r.enCours ? " · en cours" : ""} · HT</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex gap-2 mt-2" aria-hidden>
        <div className="w-[46px] shrink-0" />
        <ol className="flex-1 m-0 p-0 list-none grid" style={colonnes}>
          {revenus.map((r, i) => (
            <li key={r.mois + i} className={`text-center text-[11.5px] ${r.enCours ? "text-ink font-semibold" : "text-faint"} ${(revenus.length - 1 - i) % 3 ? "invisible sm:visible" : ""} whitespace-nowrap`}>
              {nom(r)}
            </li>
          ))}
        </ol>
      </div>

    </figure>
  );
}

/** Une barre par offre, sur la même base : Chambres en service, et leur revenu mensuel */
export function RepartitionOffres({ offres }: { offres: { nom: string; chambres: number; mensuel: number }[] }) {
  const total = offres.reduce((t, o) => t + o.chambres, 0);
  return (
    <ul className="m-0 p-0 list-none flex flex-col gap-4">
      {offres.map((o) => {
        const part = total ? Math.round((o.chambres / total) * 100) : 0;
        return (
          <li key={o.nom}>
            <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
              <span className="font-semibold text-ink truncate">{o.nom}</span>
              <span className="font-semibold text-ink tabular-nums">{o.chambres}</span>
            </div>
            <div
              role="meter"
              aria-label={`${o.nom} : ${o.chambres} Chambre${o.chambres > 1 ? "s" : ""}, ${part} %`}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={o.chambres}
              className="mt-1.5 h-2 rounded-full bg-surface-3 overflow-hidden"
            >
              <div className="h-full rounded-full bg-navy" style={{ width: `${part}%` }} />
            </div>
            <div className="mt-1 flex justify-between gap-3 text-[12px] text-muted tabular-nums">
              <span>{o.mensuel > 0 ? `${fmtRond(o.mensuel)} / mois` : "Gratuite"}</span>
              <span>{part} %</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
