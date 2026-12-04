"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUp, Check, CircleAlert, RotateCcw, Sparkles, X } from "lucide-react";
import { ajouterQuestion, type BulleAgent, type ReponseAgent } from "@/lib/agent/base";

const CLE = "agent-ia";
const SUGGESTIONS = ["Qui est en retard de paiement ?", "Créer un événement", "Prochains événements", "Préparer une newsletter"];

type Etat = { messages: unknown[]; fil: BulleAgent[] };
type Message = Parameters<typeof ajouterQuestion>[0][number];

function lireEtat(): Etat {
  try {
    const brut = sessionStorage.getItem(CLE);
    const e = brut ? (JSON.parse(brut) as Etat) : null;
    if (e && Array.isArray(e.messages) && Array.isArray(e.fil)) return e;
  } catch {}
  return { messages: [], fil: [] };
}

export function AgentIA({ iaActive, prenom }: { iaActive: boolean; prenom: string }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [etat, setEtat] = useState<Etat>({ messages: [], fil: [] });
  const [texte, setTexte] = useState("");
  const [enCours, setEnCours] = useState(false);
  const charge = useRef(false);
  const saisie = useRef<HTMLTextAreaElement>(null);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!charge.current) return;
    try {
      sessionStorage.setItem(CLE, JSON.stringify(etat));
    } catch {}
  }, [etat]);
  useEffect(() => {
    if (ouvert) fin.current?.scrollIntoView({ block: "end" });
  }, [ouvert, etat.fil.length, enCours]);
  useEffect(() => {
    if (!ouvert) return;
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOuvert(false);
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [ouvert]);

  const enAttente = etat.fil.some((b) => b.type === "proposition" && !b.etat);

  function basculer() {
    if (!charge.current) {
      charge.current = true;
      setEtat(lireEtat());
    }
    setOuvert((o) => !o);
    setTimeout(() => saisie.current?.focus(), 50);
  }

  async function appeler(corps: object, base: Etat) {
    setEnCours(true);
    try {
      const rep = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      const r = (await rep.json().catch(() => ({}))) as ReponseAgent;
      const nouvelles: BulleAgent[] = [...(r.bulles ?? []), ...(r.erreur ? [{ type: "erreur" as const, texte: r.erreur }] : [])];
      if (!nouvelles.length) nouvelles.push({ type: "erreur", texte: "Pas de réponse. Réessayez." });
      setEtat({ messages: r.messages ?? base.messages, fil: [...base.fil, ...nouvelles] });
      if (r.bulles?.some((b) => b.type === "resultat" && b.ok)) router.refresh();
    } catch {
      setEtat({ ...base, fil: [...base.fil, { type: "erreur", texte: "Connexion perdue. Réessayez." }] });
    } finally {
      setEnCours(false);
      setTimeout(() => saisie.current?.focus(), 30);
    }
  }

  function envoyer(question: string) {
    const q = question.trim();
    if (!q || enCours || enAttente || !iaActive) return;
    setTexte("");
    const fil = [...etat.fil, { type: "moi" as const, texte: q }];
    setEtat({ ...etat, fil });
    void appeler({ messages: ajouterQuestion(etat.messages as Message[], q) }, { messages: etat.messages, fil });
  }

  function decider(toolUseId: string, approuve: boolean) {
    if (enCours) return;
    const fil = etat.fil.map((b) =>
      b.type === "proposition" && b.toolUseId === toolUseId ? { ...b, etat: approuve ? ("confirmee" as const) : ("annulee" as const) } : b,
    );
    const base = { messages: etat.messages, fil };
    setEtat(base);
    void appeler({ messages: etat.messages, confirmation: { toolUseId, approuve } }, base);
  }

  function recommencer() {
    if (enCours) return;
    setEtat({ messages: [], fil: [] });
    setTexte("");
    saisie.current?.focus();
  }

  return (
    <>
      <button
        type="button"
        aria-label={ouvert ? "Fermer l’assistant IA" : "Assistant IA"}
        aria-expanded={ouvert}
        onClick={basculer}
        className="sur-laterale print:hidden fixed z-[60] right-4 bottom-4 w-14 h-14 rounded-full flex items-center justify-center text-white border-2 border-white/90 cursor-pointer shadow-[0_10px_28px_-6px_rgba(15,29,44,0.6)] transition-transform duration-200 hover:scale-105"
        style={{ background: "var(--laterale)" }}
      >
        {ouvert ? <X size={24} aria-hidden /> : <Sparkles size={24} aria-hidden />}
        {enAttente && !ouvert ? (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-accent border-2 border-white" aria-hidden />
        ) : null}
      </button>

      {ouvert ? (
        <div
          role="dialog"
          aria-label="Assistant IA"
          className="anim-echelle origin-bottom-right print:hidden fixed z-[61] right-4 bottom-[84px] w-[min(410px,calc(100vw-32px))] h-[min(620px,calc(100dvh-110px))] flex flex-col bg-surface text-ink border border-line rounded-[var(--radius-l)] shadow-[0_22px_60px_-14px_rgba(15,29,44,0.5)] overflow-hidden"
        >
          <div className="sur-superieure flex items-center gap-3 px-3.5 py-3 text-white shrink-0" style={{ background: "var(--superieure)" }}>
            <span className="w-10 h-10 rounded-full bg-white/12 flex items-center justify-center shrink-0">
              <Sparkles size={19} aria-hidden />
            </span>
            <div className="min-w-0 flex-1 text-[15px] font-semibold leading-tight truncate">Assistant IA</div>
            {etat.fil.length ? (
              <button
                type="button"
                onClick={recommencer}
                disabled={enCours}
                title="Nouvelle conversation"
                aria-label="Nouvelle conversation"
                className="w-8 h-8 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer border-0 shrink-0 disabled:opacity-50"
              >
                <RotateCcw size={16} aria-hidden />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setOuvert(false)}
              aria-label="Fermer"
              className="w-8 h-8 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer border-0 shrink-0"
            >
              <X size={17} aria-hidden />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-4 bg-[#f7f9fc]">
            <div className="min-h-full flex flex-col gap-2">
              {etat.fil.length === 0 ? (
                <div className="my-auto flex flex-col gap-3">
                  <div className="self-start max-w-[88%] px-3.5 py-3 bg-surface border border-line rounded-[14px] rounded-bl-[4px] text-[13.5px] leading-relaxed">
                    <strong className="block mb-1">Bonjour {prenom},</strong>
                    {iaActive ? "que puis-je faire pour vous ?" : "L’IA n’est pas encore branchée."}
                  </div>
                  {iaActive ? (
                    <div className="flex flex-wrap gap-1.5">
                      {SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => envoyer(s)}
                          className="text-left text-[12.5px] font-medium px-3 py-1.5 rounded-full border border-accent/30 bg-accent-soft text-accent-strong cursor-pointer hover:border-accent/60"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                etat.fil.map((b, i) => <Bulle key={i} bulle={b} enCours={enCours} decider={decider} />)
              )}
              {enCours ? (
                <div className="self-start px-3.5 py-3 bg-surface border border-line rounded-[14px] rounded-bl-[4px] flex gap-1" role="status" aria-label="L’assistant réfléchit">
                  {[0, 150, 300].map((d) => (
                    <span key={d} className="w-1.5 h-1.5 rounded-full bg-faint motion-safe:animate-bounce" style={{ animationDelay: `${d}ms` }} />
                  ))}
                </div>
              ) : null}
              <div ref={fin} />
            </div>
          </div>

          <form
            className="shrink-0 border-t border-line bg-surface px-3 pt-2.5 pb-3 flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              envoyer(texte);
            }}
          >
            <textarea
              ref={saisie}
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  envoyer(texte);
                }
              }}
              rows={1}
              maxLength={4000}
              disabled={!iaActive}
              placeholder={enAttente ? "Confirmez ou annulez d’abord" : "Votre demande…"}
              aria-label="Votre demande"
              className="flex-1 min-w-0 resize-none rounded-[20px] border border-line bg-surface-2 text-ink px-3.5 py-2.5 text-[13.5px] leading-[1.4] outline-none focus:border-navy focus:bg-surface max-h-[120px] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!iaActive || enCours || enAttente || !texte.trim()}
              aria-label="Envoyer"
              className="w-10 h-10 rounded-full bg-accent text-white flex items-center justify-center shrink-0 border-0 cursor-pointer transition-opacity disabled:opacity-40 disabled:cursor-default"
            >
              <ArrowUp size={18} aria-hidden />
            </button>
          </form>
        </div>
      ) : null}
    </>
  );
}

function Bulle({
  bulle: b,
  enCours,
  decider,
}: {
  bulle: BulleAgent;
  enCours: boolean;
  decider: (toolUseId: string, approuve: boolean) => void;
}) {
  const texte = "text-[13.3px] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]";
  if (b.type === "moi") {
    return <div className={`self-end max-w-[82%] px-3 py-2 bg-accent text-white rounded-[14px] rounded-br-[4px] ${texte}`}>{b.texte}</div>;
  }
  if (b.type === "texte") {
    return <div className={`self-start max-w-[88%] px-3 py-2 bg-surface border border-line rounded-[14px] rounded-bl-[4px] ${texte}`}>{b.texte}</div>;
  }
  if (b.type === "erreur") {
    return (
      <p role="alert" className="self-start m-0 max-w-[88%] inline-flex gap-1.5 text-[12.5px] text-bad">
        <CircleAlert size={15} className="shrink-0 mt-px" aria-hidden /> {b.texte}
      </p>
    );
  }
  if (b.type === "resultat") {
    return (
      <div className={`self-start max-w-[88%] px-3 py-2 rounded-[14px] border bg-surface text-[13px] ${b.ok ? "border-success-strong/30" : "border-bad/30"}`}>
        <span className={`inline-flex gap-1.5 font-semibold ${b.ok ? "text-success-strong" : "text-bad"}`}>
          {b.ok ? <Check size={15} className="shrink-0 mt-0.5" aria-hidden /> : <CircleAlert size={15} className="shrink-0 mt-0.5" aria-hidden />}
          {b.message}
        </span>
        {b.lien ? (
          <Link href={b.lien} className="mt-1 flex items-center gap-1 text-[12.5px] font-semibold text-accent no-underline hover:underline">
            Ouvrir <ArrowRight size={13} aria-hidden />
          </Link>
        ) : null}
      </div>
    );
  }
  return (
    <div className="self-stretch px-3.5 py-3 rounded-[14px] border border-accent/35 bg-surface">
      <p className={`m-0 font-medium ${texte}`}>{b.resume}</p>
      {b.etat ? (
        <p className="m-0 mt-2 text-[12px] font-semibold text-muted">{b.etat === "confirmee" ? "Confirmé" : "Annulé"}</p>
      ) : (
        <div className="mt-2.5 flex gap-2">
          <button type="button" disabled={enCours} onClick={() => decider(b.toolUseId, true)} className="btn-action btn-action-sm disabled:opacity-60">
            <Check size={14} aria-hidden /> Confirmer
          </button>
          <button
            type="button"
            disabled={enCours}
            onClick={() => decider(b.toolUseId, false)}
            className="px-3 py-1.5 rounded-[var(--radius-s)] border border-line bg-surface text-ink text-[13px] font-semibold cursor-pointer hover:bg-surface-2 disabled:opacity-60"
          >
            Annuler
          </button>
        </div>
      )}
    </div>
  );
}
