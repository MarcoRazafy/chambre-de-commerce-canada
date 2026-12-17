"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MessageSquarePlus, Search, X } from "lucide-react";
import { ouvrirConversation } from "@/lib/actions/messages";
import type { Space } from "@/lib/types";
import { NouveauGroupe } from "./Groupe";
import type { ElementACocher } from "./ListeACocher";
import { Pastille, normaliser } from "./outils";

export interface ResumeFil {
  id: string;
  nom: string;
  sousTitre: string;
  avatar: string | null;
  init: string;
  type: "individuel" | "groupe";
  unread: number;
  heure: string;
  apercu: string;
}

export interface MembreJoignable {
  id: string;
  nom: string;
  secteur: string;
  vignette: string | null;
  referent: string | null;
}

const CARTE_ACTIVE = "bg-surface border-line shadow-[var(--shadow)]";
const TEINTES = {
  normal: "border-transparent hover:bg-surface-3",
  actif: CARTE_ACTIVE,
  implicite:
    "border-transparent hover:bg-surface-3 md:bg-surface md:border-line md:shadow-[var(--shadow)] md:hover:bg-surface",
};
const PASTILLE = {
  groupe: "bg-navy-soft text-navy",
  individuel: "bg-accent-soft text-accent-strong",
};

export function ListeFils({
  fils,
  actifId,
  choixExplicite,
  base,
  space,
  membres,
  personnes,
  className = "flex",
}: {
  fils: ResumeFil[];
  actifId: string;
  choixExplicite: boolean;
  base: string;
  space: Space;
  membres: MembreJoignable[];
  personnes: ElementACocher[];
  className?: string;
}) {
  const [saisie, setSaisie] = useState("");
  const terme = normaliser(saisie.trim());

  const filsTrouves = useMemo(
    () =>
      terme
        ? fils.filter((f) =>
            normaliser(`${f.nom} ${f.sousTitre} ${f.apercu}`).includes(terme),
          )
        : fils,
    [fils, terme],
  );

  const membresTrouves = useMemo(
    () =>
      terme
        ? membres.filter((m) =>
            normaliser(`${m.nom} ${m.secteur} ${m.referent ?? ""}`).includes(
              terme,
            ),
          )
        : [],
    [membres, terme],
  );

  return (
    <div
      className={`w-full md:w-[300px] md:shrink-0 flex-col gap-2 min-h-0 ${className}`}
    >
      <div className="px-0.5 shrink-0 flex gap-2">
        <div className="relative flex-1 min-w-0">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
          />
          <input
            type="search"
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder="Rechercher…"
            aria-label="Rechercher une personne ou une conversation"
            className="w-full h-10 rounded-[9px] border border-line bg-surface text-ink pl-9 pr-8 text-[13px] outline-none focus:border-accent"
          />
          {saisie ? (
            <button
              type="button"
              onClick={() => setSaisie("")}
              aria-label="Effacer"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-faint cursor-pointer hover:bg-line hover:text-ink"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
        {space === "admin" ? (
          <NouveauGroupe space={space} personnes={personnes} />
        ) : null}
      </div>

      <div className="overflow-y-auto flex-1 min-h-0 flex flex-col gap-1 px-0.5 pt-0.5 pb-2">
        {filsTrouves.map((f) => {
          const teinte =
            f.id !== actifId
              ? TEINTES.normal
              : choixExplicite
                ? TEINTES.actif
                : TEINTES.implicite;
          return (
            <Link
              key={f.id}
              href={`${base}?t=${f.id}`}
              className={`flex gap-2.5 px-2.5 py-2.5 rounded-[10px] border no-underline text-ink ${teinte}`}
            >
              <Pastille
                src={f.avatar}
                alt={f.nom}
                initiales={f.init}
                taille={36}
                className={PASTILLE[f.type]}
              />
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-1.5 items-baseline">
                  <span className="font-semibold text-[13px] truncate">
                    {f.nom}
                  </span>
                  <span
                    className="text-[10.5px] shrink-0 tabular-nums text-faint"
                  >
                    {f.heure}
                  </span>
                  {f.unread ? (
                    <span className="text-[10.5px] font-bold px-[7px] py-px rounded-full bg-accent text-white shrink-0">
                      {f.unread}
                    </span>
                  ) : null}
                </div>
                <div className="text-[11.6px] truncate text-muted">
                  {f.apercu}
                </div>
              </div>
            </Link>
          );
        })}

        {terme && filsTrouves.length === 0 && membresTrouves.length === 0 ? (
          <p className="m-0 px-4 py-6 text-[12.8px] text-faint text-center">
            Personne ne correspond à « {saisie.trim()} ».
          </p>
        ) : null}

        {membresTrouves.length ? (
          <div>
            <div className="px-2.5 pt-3 pb-1.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-faint">
              Nouvelle conversation
            </div>
            {membresTrouves.map((m) => (
              <form key={m.id} action={ouvrirConversation}>
                <input type="hidden" name="memberId" value={m.id} />
                <input type="hidden" name="space" value={space} />
                <button
                  type="submit"
                  className="w-full flex gap-2.5 items-center px-2.5 py-2 rounded-[10px] text-left cursor-pointer bg-transparent border-0 hover:bg-surface-3"
                >
                  <Pastille
                    src={m.vignette}
                    alt={m.nom}
                    initiales={m.nom.slice(0, 2).toUpperCase()}
                    taille={32}
                    className="bg-accent-soft text-accent-strong"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-[12.8px] text-ink truncate">
                      {m.referent ?? m.nom}
                    </span>
                    <span className="block text-[11.4px] text-faint truncate">
                      {m.referent ? `${m.nom} · ` : ""}
                      {m.secteur}
                    </span>
                  </span>
                  <MessageSquarePlus
                    size={15}
                    className="text-accent shrink-0"
                  />
                </button>
              </form>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
