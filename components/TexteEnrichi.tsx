import { Fragment, type ReactNode } from "react";
import { TexteLie } from "@/components/TexteLie";
import { lireBlocs, parLien, type Morceau } from "@/lib/texte-enrichi";

function Style({ m, children }: { m: Morceau; children: ReactNode }) {
  let x = children;
  if (m.couleur) x = <span style={{ color: m.couleur }}>{x}</span>;
  if (m.souligne) x = <u>{x}</u>;
  if (m.italique) x = <em>{x}</em>;
  if (m.gras) x = <strong>{x}</strong>;
  return x;
}

function Morceaux({ liste }: { liste: Morceau[] }) {
  return parLien(liste).map((g, i) =>
    g.lien ? (
      <a key={i} href={g.lien} {...(/^https?:/i.test(g.lien) ? { target: "_blank" } : {})} rel="noopener noreferrer nofollow ugc" className="text-accent underline underline-offset-2 decoration-accent/40 hover:decoration-accent [overflow-wrap:anywhere]">
        {g.morceaux.map((m, k) => <Style key={k} m={m}>{m.texte}</Style>)}
      </a>
    ) : (
      <Fragment key={i}>
        {g.morceaux.map((m, k) => <Style key={k} m={m}><TexteLie texte={m.texte} /></Style>)}
      </Fragment>
    ),
  );
}

/** Texte saisi avec ou sans mise en forme (présentation d'un événement) */
export function TexteEnrichi({ texte, className = "" }: { texte: string; className?: string }) {
  return (
    <div className={`flex flex-col gap-3.5 whitespace-pre-line [overflow-wrap:anywhere] ${className}`}>
      {lireBlocs(texte).map((b, i) => {
        if (b.type === "p") return <p key={i} className="m-0" style={b.align ? { textAlign: b.align as "center" } : undefined}><Morceaux liste={b.morceaux} /></p>;
        const Liste = b.type;
        return (
          <Liste key={i} className={`m-0 pl-5 space-y-1 ${b.type === "ul" ? "list-disc" : "list-decimal"}`}>
            {b.items.map((x, k) => <li key={k}><Morceaux liste={x} /></li>)}
          </Liste>
        );
      })}
    </div>
  );
}
