"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUp, CalendarClock, CalendarPlus, Check, ChevronRight, CircleAlert, Hourglass, MessageSquarePlus, PencilLine, RotateCw, Send, Square, X } from "lucide-react";
import { Mascotte, SigleAssistant } from "@/components/agent/Mascotte";
import { ajouterQuestion, decouperTexte, segmentsLigne, type BulleAgent, type ReponseAgent } from "@/lib/agent/base";

const CLE = "agent-ia";
const SUGGESTIONS = [
  { texte: "Qui est en retard de paiement ?", Icone: Hourglass },
  { texte: "Créer un événement", Icone: CalendarPlus },
  { texte: "Prochains événements", Icone: CalendarClock },
  { texte: "Préparer une newsletter", Icone: Send },
];
const HAUTEUR_SAISIE = 120;
const BOUTON_ENTETE =
  "w-9 h-9 max-sm:w-11 max-sm:h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer border-0 shrink-0 transition-colors disabled:opacity-50 disabled:cursor-default";
const cote = (b: BulleAgent) => (b.type === "moi" ? "moi" : "ia");

type Etat = { messages: unknown[]; fil: BulleAgent[] };
type Corps = { messages: unknown[]; confirmation?: { toolUseId: string; approuve: boolean; correction?: string } };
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
  const [reprise, setReprise] = useState<Corps | null>(null);
  const [arretable, setArretable] = useState(false);
  const charge = useRef(false);
  const arret = useRef<AbortController | null>(null);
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
  useEffect(() => {
    const champ = saisie.current;
    if (!champ) return;
    champ.style.height = "auto";
    champ.style.height = `${Math.min(champ.scrollHeight, HAUTEUR_SAISIE)}px`;
  }, [texte, ouvert]);

  const enAttente = etat.fil.some((b) => b.type === "proposition" && !b.etat);

  function basculer() {
    if (!charge.current) {
      charge.current = true;
      setEtat(lireEtat());
    }
    setOuvert((o) => !o);
    setTimeout(() => saisie.current?.focus(), 50);
  }

  async function appeler(corps: Corps, base: Etat) {
    // Une action confirmée s’exécute côté serveur : ni arrêt ni second envoi, pour ne jamais la faire deux fois.
    const sansRisque = corps.confirmation?.approuve !== true;
    const controle = new AbortController();
    arret.current = sansRisque ? controle : null;
    setReprise(null);
    setArretable(sansRisque);
    setEnCours(true);
    try {
      const rep = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...corps, page: `${location.pathname}${location.search}` }),
        signal: controle.signal,
      });
      const r = (await rep.json().catch(() => ({}))) as ReponseAgent;
      const nouvelles: BulleAgent[] = [...(r.bulles ?? []), ...(r.erreur ? [{ type: "erreur" as const, texte: r.erreur }] : [])];
      if (!nouvelles.length) nouvelles.push({ type: "erreur", texte: "Pas de réponse. Réessayez." });
      const messages = r.messages ?? base.messages;
      setEtat({ messages, fil: [...base.fil, ...nouvelles] });
      if (nouvelles.at(-1)?.type === "erreur") {
        const suite = (messages.at(-1) as { role?: string } | undefined)?.role === "user";
        if (r.messages && suite) setReprise({ messages });
        else if (!r.messages && sansRisque) setReprise(corps);
      }
      if (r.bulles?.some((b) => b.type === "resultat" && b.ok)) router.refresh();
    } catch {
      const arrete = controle.signal.aborted;
      setEtat({ ...base, fil: [...base.fil, { type: "erreur", texte: arrete ? "Réponse arrêtée." : "Connexion perdue. Réessayez." }] });
      if (sansRisque) setReprise(corps);
    } finally {
      arret.current = null;
      setEnCours(false);
      setTimeout(() => saisie.current?.focus(), 30);
    }
  }

  function envoyer(question: string) {
    const q = question.trim();
    if (!q || enCours || !iaActive) return;
    setTexte("");
    const attente = etat.fil.find((b) => b.type === "proposition" && !b.etat);
    if (attente?.type === "proposition") {
      // Écrire pendant qu’une action attend : elle est mise de côté et l’assistant la propose de nouveau, corrigée.
      const fil = [...etat.fil.map((b) => (b === attente ? { ...b, etat: "corrigee" as const } : b)), { type: "moi" as const, texte: q }];
      const base = { messages: etat.messages, fil };
      setEtat(base);
      void appeler({ messages: etat.messages, confirmation: { toolUseId: attente.toolUseId, approuve: false, correction: q } }, base);
      return;
    }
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

  function reessayer() {
    if (!reprise || enCours) return;
    const fil = etat.fil.at(-1)?.type === "erreur" ? etat.fil.slice(0, -1) : etat.fil;
    const base = { messages: etat.messages, fil };
    setEtat(base);
    void appeler(reprise, base);
  }

  function recommencer() {
    if (enCours) return;
    setEtat({ messages: [], fil: [] });
    setReprise(null);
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
        {ouvert ? <X size={24} aria-hidden /> : <SigleAssistant size={38} />}
        {enAttente && !ouvert ? (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-accent border-2 border-white" aria-hidden />
        ) : null}
      </button>

      {ouvert ? (
        <div
          role="dialog"
          aria-label="Assistant IA"
          className="anim-echelle origin-bottom-right print:hidden fixed z-[61] right-4 bottom-[84px] w-[min(420px,calc(100vw-32px))] h-[min(640px,calc(100dvh-110px))] max-sm:inset-0 max-sm:w-auto max-sm:h-auto max-sm:rounded-none max-sm:border-0 flex flex-col bg-surface text-ink border border-line rounded-[var(--radius-l)] shadow-[0_22px_60px_-14px_rgba(15,29,44,0.5)] overflow-hidden"
        >
          <div className="sur-superieure flex items-center gap-2 pl-4 pr-3 py-3 text-white shrink-0" style={{ background: "var(--superieure)" }}>
            <SigleAssistant size={32} />
            <div className="min-w-0 flex-1 ml-1 text-[15px] font-semibold leading-tight truncate">Assistant IA</div>
            {etat.fil.length ? (
              <button type="button" onClick={recommencer} disabled={enCours} title="Nouvelle conversation" aria-label="Nouvelle conversation" className={BOUTON_ENTETE}>
                <MessageSquarePlus size={17} aria-hidden />
              </button>
            ) : null}
            <button type="button" onClick={() => setOuvert(false)} title="Fermer" aria-label="Fermer" className={BOUTON_ENTETE}>
              <X size={18} aria-hidden />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-4 bg-surface-2">
            <div
              className="min-h-full flex flex-col gap-1.5 [&>*:first-child]:mt-0"
              role="log"
              aria-live="polite"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a") && window.innerWidth < 640) setOuvert(false);
              }}
            >
              {etat.fil.length === 0 ? (
                <div className="my-auto flex flex-col items-center text-center px-1 py-2">
                  <Mascotte taille={88} />
                  <h2 className="m-0 mt-4 text-[19px] font-semibold leading-tight">Bonjour {prenom}</h2>
                  <p className="m-0 mt-1 text-[14px] text-muted">{iaActive ? "Que puis-je faire pour vous ?" : "L’IA n’est pas encore branchée."}</p>
                  {iaActive ? (
                    <ul className="m-0 mt-5 p-0 w-full list-none flex flex-col gap-2" role="list">
                      {SUGGESTIONS.map(({ texte: s, Icone }) => (
                        <li key={s}>
                          <button
                            type="button"
                            onClick={() => envoyer(s)}
                            className="group w-full min-h-12 flex items-center gap-3 pl-3.5 pr-3 py-2 rounded-xl border border-line bg-surface text-left text-ink cursor-pointer transition-[border-color,box-shadow] hover:border-accent/45 hover:shadow-[0_6px_16px_-10px_rgba(15,29,44,0.45)]"
                          >
                            <Icone size={20} className="shrink-0 text-ink" aria-hidden />
                            <span className="min-w-0 flex-1 text-[13.5px] font-medium">{s}</span>
                            <ChevronRight size={16} className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : (
                etat.fil.map((b, i) => <Bulle key={i} bulle={b} suite={i > 0 && cote(etat.fil[i - 1]) === cote(b)} enCours={enCours} decider={decider} />)
              )}
              {reprise && !enCours && etat.fil.at(-1)?.type === "erreur" ? (
                <button
                  type="button"
                  onClick={reessayer}
                  className="self-start ml-9 min-h-9 px-3 inline-flex items-center gap-1.5 rounded-full border border-line-champ bg-surface text-ink text-[13px] font-semibold cursor-pointer transition-colors hover:bg-surface-3"
                >
                  <RotateCw size={14} aria-hidden /> Réessayer
                </button>
              ) : null}
              {enCours ? (
                <Ligne suite={etat.fil.length > 0 && cote(etat.fil[etat.fil.length - 1]) === "ia"}>
                  <div className="h-10 px-4 bg-surface border border-line rounded-2xl flex items-center gap-1" role="status" aria-label="L’assistant réfléchit">
                    {[0, 150, 300].map((d) => (
                      <span key={d} className="w-1.5 h-1.5 rounded-full bg-faint motion-safe:animate-bounce" style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </div>
                </Ligne>
              ) : null}
              <div ref={fin} />
            </div>
          </div>

          <form
            className="shrink-0 border-t border-line bg-surface px-3 pt-2.5 pb-3 max-sm:pb-[max(12px,env(safe-area-inset-bottom))]"
            onSubmit={(e) => {
              e.preventDefault();
              envoyer(texte);
            }}
          >
            <div className="flex items-end gap-2 pl-4 pr-1.5 py-1.5 rounded-[24px] border border-line-champ bg-surface transition-[border-color,box-shadow] focus-within:border-navy focus-within:shadow-[0_0_0_3px_var(--navy-soft)] has-[:disabled]:bg-surface-2">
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
                placeholder={enAttente ? "Confirmez, ou écrivez une correction" : "Votre demande…"}
                aria-label="Votre demande"
                style={{ outline: "none", maxHeight: HAUTEUR_SAISIE }}
                className="flex-1 min-w-0 resize-none border-0 bg-transparent text-ink py-[7px] text-[14px] max-sm:text-[16px] leading-[1.45] placeholder:text-faint disabled:cursor-not-allowed"
              />
              {enCours && arretable ? (
                <button
                  type="button"
                  onClick={() => arret.current?.abort()}
                  title="Arrêter"
                  aria-label="Arrêter la réponse"
                  className="w-9 h-9 rounded-full bg-ink text-white flex items-center justify-center shrink-0 border-0 cursor-pointer"
                >
                  <Square size={13} fill="currentColor" aria-hidden />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!iaActive || enCours || !texte.trim()}
                  aria-label="Envoyer"
                  className="w-9 h-9 rounded-full bg-accent text-white flex items-center justify-center shrink-0 border-0 cursor-pointer transition-colors hover:bg-accent-strong disabled:bg-surface-3 disabled:text-faint disabled:cursor-default"
                >
                  <ArrowUp size={18} aria-hidden />
                </button>
              )}
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}

function Texte({ texte }: { texte: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      {decouperTexte(texte).map((bloc, i) =>
        bloc.liste ? (
          <ul key={i} className="m-0 p-0 list-none flex flex-col gap-1" role="list">
            {bloc.lignes.map((ligne, j) => (
              <li key={j} className="flex gap-2">
                <span className="mt-[0.62em] w-[5px] h-[5px] rounded-full bg-accent/70 shrink-0" aria-hidden />
                <span className="min-w-0">
                  <Gras ligne={ligne} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={i} className="m-0 whitespace-pre-line">
            <Gras ligne={bloc.lignes.join("\n")} />
          </p>
        ),
      )}
    </div>
  );
}

function Gras({ ligne }: { ligne: string }) {
  return (
    <>
      {segmentsLigne(ligne).map((s, i) =>
        s.lien ? (
          <Link key={i} href={s.lien} className="font-semibold text-accent underline underline-offset-2 hover:no-underline">
            {s.t}
          </Link>
        ) : s.gras ? (
          <strong key={i}>{s.t}</strong>
        ) : (
          s.t
        ),
      )}
    </>
  );
}

/** Une rangée de l’assistant : sa pastille en tête de groupe, puis le contenu. */
function Ligne({ suite, children }: { suite: boolean; children: React.ReactNode }) {
  return (
    <div className={`anim-glisse flex items-start gap-2 ${suite ? "" : "mt-3"}`}>
      {suite ? (
        <span className="w-7 shrink-0" aria-hidden />
      ) : (
        <span className="mt-1.5 text-ink shrink-0">
          <SigleAssistant size={28} />
        </span>
      )}
      <div className="min-w-0 flex-1 flex flex-col items-start">{children}</div>
    </div>
  );
}

function Bulle({
  bulle: b,
  suite,
  enCours,
  decider,
}: {
  bulle: BulleAgent;
  suite: boolean;
  enCours: boolean;
  decider: (toolUseId: string, approuve: boolean) => void;
}) {
  const texte = "text-[14px] leading-[1.5] [overflow-wrap:anywhere]";
  if (b.type === "moi") {
    return (
      <div className={`anim-glisse self-end max-w-[85%] px-3.5 py-2 bg-accent text-white rounded-2xl rounded-br-md whitespace-pre-line ${texte} ${suite ? "" : "mt-3"}`}>{b.texte}</div>
    );
  }
  if (b.type === "texte") {
    return (
      <Ligne suite={suite}>
        <div className={`px-3.5 py-2.5 bg-surface border border-line rounded-2xl ${suite ? "" : "rounded-tl-md"} ${texte}`}>
          <Texte texte={b.texte} />
        </div>
      </Ligne>
    );
  }
  if (b.type === "erreur") {
    return (
      <Ligne suite={suite}>
        <p role="alert" className="m-0 px-3 py-2 rounded-xl bg-bad-soft text-bad flex gap-2 text-[13px] leading-[1.45] font-medium">
          <CircleAlert size={16} className="shrink-0 mt-px" aria-hidden /> {b.texte}
        </p>
      </Ligne>
    );
  }
  if (b.type === "resultat") {
    return (
      <Ligne suite={suite}>
        <div className={`px-3 py-2.5 rounded-xl flex gap-2.5 text-[13.5px] leading-[1.45] ${b.ok ? "bg-success-soft text-success-strong" : "bg-bad-soft text-bad"}`}>
          <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white ${b.ok ? "bg-success-strong" : "bg-bad"}`} aria-hidden>
            {b.ok ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}
          </span>
          <div className="min-w-0">
            <p className="m-0 font-semibold [overflow-wrap:anywhere]">{b.message}</p>
            {b.lien ? (
              <Link href={b.lien} className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-current underline underline-offset-2 hover:no-underline">
                Ouvrir <ArrowRight size={13} aria-hidden />
              </Link>
            ) : null}
          </div>
        </div>
      </Ligne>
    );
  }
  const [titre, ...details] = b.resume.split("\n");
  return (
    <Ligne suite={suite}>
      <div className={`w-full bg-surface border rounded-2xl overflow-hidden ${b.etat ? "border-line" : "border-accent/40 shadow-[0_8px_20px_-14px_rgba(15,29,44,0.5)]"}`}>
        <div className={`px-3.5 py-3 ${texte}`}>
          <p className="m-0 font-semibold">{titre}</p>
          {details.length ? (
            <div className="mt-1.5 text-muted">
              <Texte texte={details.join("\n")} />
            </div>
          ) : null}
        </div>
        {b.etat ? (
          <p className={`m-0 px-3.5 py-2 border-t border-line bg-surface-2 flex items-center gap-1.5 text-[12.5px] font-semibold ${b.etat === "confirmee" ? "text-success-strong" : "text-muted"}`}>
            {b.etat === "confirmee" ? <Check size={14} aria-hidden /> : b.etat === "corrigee" ? <PencilLine size={14} aria-hidden /> : <X size={14} aria-hidden />}
            {b.etat === "confirmee" ? "Confirmé" : b.etat === "corrigee" ? "À corriger" : "Annulé"}
          </p>
        ) : (
          <div className="px-3.5 pb-3 flex gap-2">
            <button type="button" disabled={enCours} onClick={() => decider(b.toolUseId, true)} className="btn-action btn-action-sm flex-1 disabled:opacity-60">
              <Check size={14} aria-hidden /> Confirmer
            </button>
            <button
              type="button"
              disabled={enCours}
              onClick={() => decider(b.toolUseId, false)}
              className="flex-1 px-3 rounded-[5px] border border-line-champ bg-surface text-ink text-[13px] font-semibold cursor-pointer transition-colors hover:bg-surface-2 disabled:opacity-60 disabled:cursor-default"
            >
              Annuler
            </button>
          </div>
        )}
      </div>
    </Ligne>
  );
}
