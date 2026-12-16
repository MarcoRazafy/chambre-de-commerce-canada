import { cheminLisse, graduations, plafond, type Mois } from "@/lib/tendances";

const nombre = (v: number) => v.toLocaleString("fr-FR");
const TEXTE = "fill-muted text-[11.5px]";

/** Barres par mois ; le mois le plus fort est mis en avant, avec sa valeur. */
export function BarresMois({ mois, valeurs, format, resume }: { mois: Mois[]; valeurs: number[]; format: (v: number) => string; resume: string }) {
  const [gauche, droite, haut, base] = [40, 322, 20, 170];
  const sommet = plafond(Math.max(...valeurs, 0));
  const max = Math.max(...valeurs);
  const fort = max > 0 ? valeurs.lastIndexOf(max) : -1;
  const pas = (droite - gauche) / mois.length;
  const largeur = Math.min(32, pas * 0.68);
  const y = (v: number) => base - (v / sommet) * (base - haut);
  return (
    <svg viewBox="0 -14 330 212" role="img" aria-label={resume} className="block w-full h-auto max-h-[300px] overflow-visible">
      {graduations(sommet).map((g) => (
        <g key={g}>
          <path d={`M${gauche} ${y(g)}H${droite}`} className="stroke-line" strokeDasharray={g ? "3 4" : undefined} />
          <text x={gauche - 10} y={y(g) + 4} textAnchor="end" className={TEXTE}>
            {nombre(g)}
          </text>
        </g>
      ))}
      {mois.map((m, i) => {
        const x = gauche + pas * i + (pas - largeur) / 2;
        const hauteur = valeurs[i] > 0 ? Math.max(4, base - y(valeurs[i])) : 3;
        return (
          <g key={m.cle}>
            <rect
              x={x}
              y={base - hauteur}
              width={largeur}
              height={hauteur}
              rx={5}
              className={`anim-pousse transition-opacity hover:opacity-75 ${i === fort ? "fill-accent stroke-accent" : "fill-navy-soft stroke-line"}`}
              style={{ animationDelay: `${380 + i * 70}ms` }}
            >
              <title>{`${m.libelle} : ${format(valeurs[i])}`}</title>
            </rect>
            <text x={x + largeur / 2} y={base + 22} textAnchor="middle" className={TEXTE}>
              {m.libelle}
            </text>
          </g>
        );
      })}
      {fort >= 0 ? <Bulle x={gauche + pas * fort + pas / 2} y={y(max)} texte={format(max)} apres={380 + mois.length * 70 + 380} /> : null}
    </svg>
  );
}

function Bulle({ x, y, texte, apres }: { x: number; y: number; texte: string; apres: number }) {
  const largeur = Math.max(44, texte.length * 7.4 + 18);
  return (
    <g aria-hidden className="anim-fondu" style={{ animationDelay: `${apres}ms` }}>
      <rect x={x - largeur / 2} y={y - 30} width={largeur} height={22} rx={6} className="fill-navy" />
      <path d={`M${x - 5} ${y - 8.5}h10l-5 6z`} className="fill-navy" />
      <text x={x} y={y - 15} textAnchor="middle" className="fill-white text-[11.5px] font-semibold">
        {texte}
      </text>
    </g>
  );
}

export type Serie = { nom: string; valeurs: number[]; trait: string; puce: string; tirets: string };

/** Courbes lissées par mois, une par série ; chaque point donne sa valeur au survol. */
export function Courbes({ mois, series, resume }: { mois: Mois[]; series: Serie[]; resume: string }) {
  const [gauche, droite, haut, base] = [44, 596, 20, 170];
  const sommet = plafond(Math.max(...series.flatMap((s) => s.valeurs), 0));
  const x = (i: number) => gauche + (i * (droite - gauche)) / Math.max(1, mois.length - 1);
  const y = (v: number) => base - (v / sommet) * (base - haut);
  return (
    <svg viewBox="0 0 610 200" role="img" aria-label={resume} className="block w-full min-w-[520px] h-auto max-h-[300px] overflow-visible">
      {graduations(sommet).map((g) => (
        <g key={g}>
          <path d={`M${gauche - 4} ${y(g)}H${droite + 4}`} className="stroke-line" strokeDasharray={g ? "3 4" : undefined} />
          <text x={gauche - 14} y={y(g) + 4} textAnchor="end" className={TEXTE}>
            {nombre(g)}
          </text>
        </g>
      ))}
      {mois.map((m, i) => (
        <text key={m.cle} x={x(i)} y={base + 22} textAnchor="middle" className={TEXTE}>
          {m.libelle}
        </text>
      ))}
      <g className="anim-devoile">
        {series.map((s) => (
          <path key={s.nom} d={cheminLisse(s.valeurs.map((v, i) => [x(i), y(v)]), base)} fill="none" strokeWidth={1.8} strokeLinecap="round" strokeDasharray={s.tirets} className={s.trait} />
        ))}
      </g>
      {series.map((s) =>
        s.valeurs.map((v, i) => (
          <circle key={`${s.nom}-${mois[i].cle}`} cx={x(i)} cy={y(v)} r={7} fill="transparent">
            <title>{`${mois[i].libelle} · ${s.nom} : ${nombre(v)}`}</title>
          </circle>
        )),
      )}
    </svg>
  );
}

export function Legende({ series }: { series: { nom: string; puce: string }[] }) {
  return (
    <ul className="list-none m-0 p-0 flex flex-wrap gap-x-5 gap-y-1.5 text-[13.5px] text-ink">
      {series.map((s) => (
        <li key={s.nom} className="flex items-center gap-2">
          <span aria-hidden className={`w-3 h-3 rounded-[3px] shrink-0 ${s.puce}`} />
          {s.nom}
        </li>
      ))}
    </ul>
  );
}
