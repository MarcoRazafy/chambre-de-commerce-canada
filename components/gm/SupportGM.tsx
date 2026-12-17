"use client";

import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SendHorizontal } from "lucide-react";
import { PiecesJointes } from "@/components/messagerie/PiecesJointes";
import { ajouterPieces, BoutonJoindre, PiecesChoisies } from "@/components/support/ChoixPieces";
import { TexteLie } from "@/components/TexteLie";
import { marquerLuSupportIT, repondreSupportIT } from "@/lib/actions/gm-support";
import { heureExacte, jourLisible } from "@/lib/enums";
import type { ResultatEnvoi } from "@/lib/support-it";
import type { MessageSupport } from "@/lib/support";

type Cote = "gm" | "membre";
const urlPiece = (cote: Cote) => (id: string, telecharger = false) =>
  `${cote === "gm" ? "/gm/pieces" : "/membre/support-it/pieces"}/${id}${telecharger ? "?telecharger=1" : ""}`;

export function FilSupportGM({
  messages,
  cote = "gm",
  sobre = false,
}: {
  messages: MessageSupport[];
  cote?: Cote;
  sobre?: boolean;
}) {
  return (
    <div
      className={`flex-1 min-h-0 overflow-y-auto flex flex-col-reverse px-4 py-4 ${sobre ? "bg-surface" : "bg-[#f7f9fc]"}`}
      aria-live="polite"
    >
      <div className="flex flex-col gap-1.5">
        {messages.map((m, i) => {
          const precedent = messages[i - 1];
          const jour = jourLisible(m.envoyeLe);
          const nouveauJour = !precedent || jourLisible(precedent.envoyeLe) !== jour;
          const aDroite = m.moi;
          const signe = nouveauJour || precedent?.de !== m.de || precedent?.moi !== m.moi;
          return (
            <Fragment key={m.id}>
              {nouveauJour ? (
                sobre ? (
                  <div className="flex items-center gap-3 mt-2.5 mb-1.5 text-[11.5px] font-semibold text-faint before:content-[''] before:flex-1 before:h-px before:bg-line after:content-[''] after:flex-1 after:h-px after:bg-line">
                    {jour}
                  </div>
                ) : (
                  <div className="self-center my-1.5 text-[11px] font-semibold text-muted bg-surface border border-line rounded-full px-3 py-1">
                    {jour}
                  </div>
                )
              ) : null}
              {signe && !(sobre && aDroite) ? (
                <div className={`${aDroite ? "self-end mr-1" : "self-start ml-1"} mt-1 -mb-0.5 text-[11px] font-semibold text-muted`}>
                  {cote === "gm" ? (aDroite ? `${m.de} · Support IT` : m.de) : aDroite ? "Vous" : `${m.de} · Support IT`}
                </div>
              ) : null}
              <div
                className={`${
                  aDroite
                    ? "self-end rounded-br-[4px] bg-accent text-white"
                    : `self-start rounded-bl-[4px] ${sobre ? "bg-surface-2" : "bg-surface border border-line"}`
                } max-w-[78%] min-w-0 px-3 py-2 text-[13.5px] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere] rounded-[14px] ${
                  m.pieces.length ? "min-w-[220px]" : ""
                }`}
              >
                <PiecesJointes pieces={m.pieces} moi={aDroite} space="admin" url={urlPiece(cote)} />
                <TexteLie
                  texte={m.texte}
                  classeLien={aDroite ? "text-white underline underline-offset-2 decoration-white/60 hover:decoration-white [overflow-wrap:anywhere]" : undefined}
                />
                {sobre ? null : (
                  <span className={`block text-right text-[10.5px] mt-1 tabular-nums ${aDroite ? "text-white/70" : "text-faint"}`}>
                    {heureExacte(m.envoyeLe)}
                  </span>
                )}
              </div>
              {sobre ? (
                <span className={`${aDroite ? "self-end mr-1" : "self-start ml-1"} text-[10.5px] text-faint tabular-nums`}>
                  {heureExacte(m.envoyeLe)}
                </span>
              ) : null}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

export function RedactionSupportGM({
  chambreId = "",
  membreId = "",
  action = repondreSupportIT,
  placeholder = "Écrire une réponse…",
  sobre = false,
  valeur,
  changer,
}: {
  chambreId?: string;
  membreId?: string;
  action?: (avant: ResultatEnvoi | null, formData: FormData) => Promise<ResultatEnvoi>;
  placeholder?: string;
  sobre?: boolean;
  valeur?: string;
  changer?: (texte: string) => void;
}) {
  const [interne, setInterne] = useState("");
  const texte = valeur ?? interne;
  const setTexte = changer ?? setInterne;
  const [pieces, setPieces] = useState<File[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const saisie = useRef<HTMLTextAreaElement>(null);

  const envoyer = () => {
    const contenu = texte.trim();
    if ((!contenu && !pieces.length) || enCours) return;
    const corps = new FormData();
    corps.set("chambreId", chambreId);
    corps.set("membreId", membreId);
    corps.set("texte", contenu);
    for (const f of pieces) corps.append("pieces", f);
    setErreur(null);
    demarrer(async () => {
      try {
        const r = await action(null, corps);
        if (r.ok) {
          setTexte("");
          setPieces([]);
          if (saisie.current) saisie.current.style.height = "auto";
        } else setErreur(r.erreur);
      } catch {
        setErreur("Le message n’est pas parti. Réessayez dans un instant.");
      }
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        envoyer();
      }}
      className={`shrink-0 bg-surface px-4 pb-3.5 ${sobre ? "pt-1" : "border-t border-line pt-3"}`}
    >
      {erreur ? (
        <p role="alert" className="m-0 mb-2 text-[12.5px] text-bad">
          {erreur}
        </p>
      ) : null}
      <PiecesChoisies fichiers={pieces} retirer={(i) => setPieces((p) => p.filter((_, k) => k !== i))} />
      <div
        className={
          sobre
            ? "flex items-end gap-1 rounded-xl border border-line-champ bg-surface p-1 focus-within:border-navy focus-within:shadow-[0_0_0_3px_rgb(15_29_44/0.1)]"
            : "flex items-end gap-2"
        }
      >
        <BoutonJoindre
          nu={sobre}
          desactive={enCours}
          choisir={(nouveaux) => {
            const r = ajouterPieces(pieces, nouveaux);
            setPieces(r.fichiers);
            setErreur(r.erreur);
          }}
        />
        <textarea
          ref={saisie}
          value={texte}
          onChange={(e) => {
            setTexte(e.target.value);
            const t = e.currentTarget;
            t.style.height = "auto";
            t.style.height = `${Math.min(t.scrollHeight, 160)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              envoyer();
            }
          }}
          rows={1}
          aria-label="Votre message"
          placeholder={placeholder}
          className={`flex-1 min-w-0 resize-none text-ink text-[13.5px] leading-[1.4] outline-none max-h-[160px] ${
            sobre
              ? "champ-fondu border-0 bg-transparent px-2 py-2"
              : "rounded-[20px] border border-line bg-surface-2 px-3.5 py-2.5 focus:border-navy focus:bg-surface"
          }`}
        />
        <button
          type="submit"
          disabled={(!texte.trim() && !pieces.length) || enCours}
          aria-label={enCours ? "Envoi en cours" : "Envoyer"}
          className={`${
            sobre ? "w-9 h-9 rounded-[9px]" : "w-10 h-10 rounded-full"
          } bg-accent text-white flex items-center justify-center shrink-0 border-0 cursor-pointer transition-opacity disabled:opacity-40 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-navy`}
        >
          <SendHorizontal size={17} aria-hidden />
        </button>
      </div>
      {enCours ? <p className="m-0 mt-1.5 text-[11.5px] text-muted">Envoi…</p> : null}
    </form>
  );
}

export function RelectureAuto({ intervalle = 8_000 }: { intervalle?: number }) {
  const router = useRouter();
  useEffect(() => {
    const minuterie = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, intervalle);
    return () => clearInterval(minuterie);
  }, [router, intervalle]);
  return null;
}

export function MarquerLu({
  chambreId = "",
  membreId = "",
  repere,
  seulementLarge = false,
  marquer,
}: {
  chambreId?: string;
  membreId?: string;
  repere: string;
  seulementLarge?: boolean;
  marquer?: () => Promise<void>;
}) {
  useEffect(() => {
    if (seulementLarge && !window.matchMedia("(min-width: 1024px)").matches) return;
    (marquer ? marquer() : marquerLuSupportIT(chambreId, membreId)).catch(() => {});
  }, [chambreId, membreId, repere, seulementLarge, marquer]);
  return null;
}
