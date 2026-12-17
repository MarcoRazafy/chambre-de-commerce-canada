"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUp,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronDown,
  CircleAlert,
  History,
  Hourglass,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  PencilLine,
  RotateCw,
  Search,
  Send,
  Square,
  X,
} from "lucide-react";
import { Mascotte, SigleAssistant } from "@/components/agent/Mascotte";
import { garderConversationAgent } from "@/lib/actions/agent-conversations";
import {
  ajouterQuestion,
  decouperTexte,
  quandConversation,
  segmentsLigne,
  titreConversation,
  type BulleAgent,
  type ConversationResumee,
  type EtatConversation,
  type ReponseAgent,
} from "@/lib/agent/base";

const CLE = "agent-ia";
const SUGGESTIONS = [
  { texte: "Qui est en retard de paiement ?", Icone: Hourglass },
  { texte: "Créer un événement", Icone: CalendarPlus },
  { texte: "Prochains événements", Icone: CalendarClock },
  { texte: "Préparer une newsletter", Icone: Send },
];
const HAUTEUR_SAISIE = 120;
const VIDE: Etat = { messages: [], fil: [] };
const BOUTON_NU =
  "w-9 h-9 max-sm:w-11 max-sm:h-11 rounded-[9px] bg-transparent hover:bg-surface-2 text-muted hover:text-ink flex items-center justify-center cursor-pointer border-0 shrink-0 transition-colors disabled:opacity-50 disabled:cursor-default";
const PASTILLE =
  "inline-flex items-center gap-[7px] rounded-full border border-line bg-surface text-ink font-semibold whitespace-nowrap cursor-pointer transition-colors hover:bg-surface-2 hover:border-line-champ disabled:opacity-60 disabled:cursor-default";
const LIGNE_MENU = "w-full min-h-10 flex items-center gap-2.5 px-2.5 rounded-[9px] border-0 text-left text-[13.5px] text-ink cursor-pointer transition-colors disabled:cursor-default";
const cote = (b: BulleAgent) => (b.type === "moi" ? "moi" : "ia");

type Etat = EtatConversation;
type Corps = { messages: unknown[]; confirmation?: { toolUseId: string; approuve: boolean; correction?: string } };
type Message = Parameters<typeof ajouterQuestion>[0][number];
/** L’identifiant de la conversation à l’écran : rempli à son premier enregistrement. */
type Porteur = { id: string | null };

/** L’historique se lit par une simple lecture, qui reste ouverte quand l’espace est en lecture seule. */
async function lireHistorique<T>(suite = ""): Promise<T> {
  const rep = await fetch(`/api/agent/conversations${suite}`, { headers: { Accept: "application/json" } });
  if (!rep.ok) throw new Error("historique");
  return (await rep.json()) as T;
}

function lireEtat(): { etat: Etat; id: string | null } {
  try {
    const brut = sessionStorage.getItem(CLE);
    const e = brut ? (JSON.parse(brut) as Etat & { id?: unknown }) : null;
    if (e && Array.isArray(e.messages) && Array.isArray(e.fil)) return { etat: { messages: e.messages, fil: e.fil }, id: typeof e.id === "string" ? e.id : null };
  } catch {}
  return { etat: VIDE, id: null };
}

export function AgentIA({ iaActive, prenom, lectureSeule = false }: { iaActive: boolean; prenom: string; lectureSeule?: boolean }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [plein, setPlein] = useState(false);
  const [menu, setMenu] = useState(false);
  const [etat, setEtat] = useState<Etat>(VIDE);
  const [idConv, setIdConv] = useState<string | null>(null);
  const [liste, setListe] = useState<ConversationResumee[] | null>(null);
  const [panne, setPanne] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [ouverture, setOuverture] = useState<string | null>(null);
  const [texte, setTexte] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [reprise, setReprise] = useState<Corps | null>(null);
  const [arretable, setArretable] = useState(false);
  const charge = useRef(false);
  const conv = useRef<Porteur>({ id: null });
  const file = useRef<Promise<void>>(Promise.resolve());
  const arret = useRef<AbortController | null>(null);
  const saisie = useRef<HTMLTextAreaElement>(null);
  const champRecherche = useRef<HTMLInputElement>(null);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!charge.current) return;
    try {
      sessionStorage.setItem(CLE, JSON.stringify({ ...etat, id: idConv }));
    } catch {}
  }, [etat, idConv]);
  useEffect(() => {
    if (ouvert) fin.current?.scrollIntoView({ block: "end" });
  }, [ouvert, plein, etat.fil.length, enCours]);
  useEffect(() => {
    if (!ouvert) return;
    const echap = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menu) setMenu(false);
      else setOuvert(false);
    };
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [ouvert, menu]);
  useEffect(() => {
    const champ = saisie.current;
    if (!champ) return;
    champ.style.height = "auto";
    champ.style.height = `${Math.min(champ.scrollHeight, HAUTEUR_SAISIE)}px`;
  }, [texte, ouvert, plein]);

  const enAttente = etat.fil.some((b) => b.type === "proposition" && !b.etat);
  const titre = titreConversation(etat.fil) ?? "Nouvelle conversation";
  const cherche = recherche.trim().toLocaleLowerCase("fr");
  const trouvees = (liste ?? []).filter((c) => !cherche || c.titre.toLocaleLowerCase("fr").includes(cherche));

  function basculer() {
    if (!charge.current) {
      charge.current = true;
      const garde = lireEtat();
      conv.current = { id: garde.id };
      setIdConv(garde.id);
      setEtat(garde.etat);
    }
    setMenu(false);
    setOuvert((o) => !o);
    setTimeout(() => saisie.current?.focus(), 50);
  }

  /** Garde la conversation dans l’historique. Les envois se suivent, pour ne jamais créer deux fois la même. */
  function garder(aGarder: Etat) {
    // En lecture seule, l’espace refuse tout enregistrement : la conversation reste dans cette fenêtre.
    if (lectureSeule || !aGarder.fil.some((b) => b.type === "moi")) return;
    const porteur = conv.current;
    file.current = file.current.then(async () => {
      try {
        const r = await garderConversationAgent(porteur.id, aGarder);
        if (!r) return;
        porteur.id = r.id;
        if (conv.current === porteur) setIdConv(r.id);
        setListe((l) => (l ? [r, ...l.filter((c) => c.id !== r.id)] : l));
      } catch {}
    });
  }

  async function appeler(corps: Corps, base: Etat) {
    // Une action confirmée s’exécute côté serveur : ni arrêt ni second envoi, pour ne jamais la faire deux fois.
    const sansRisque = corps.confirmation?.approuve !== true;
    const controle = new AbortController();
    const porteur = conv.current;
    arret.current = sansRisque ? controle : null;
    setReprise(null);
    setArretable(sansRisque);
    setEnCours(true);
    let final: Etat;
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
      final = { messages, fil: [...base.fil, ...nouvelles] };
      if (nouvelles.at(-1)?.type === "erreur") {
        const suite = (messages.at(-1) as { role?: string } | undefined)?.role === "user";
        if (r.messages && suite) setReprise({ messages });
        else if (!r.messages && sansRisque) setReprise(corps);
      }
      if (r.bulles?.some((b) => b.type === "resultat" && b.ok)) router.refresh();
    } catch {
      const arrete = controle.signal.aborted;
      final = { ...base, fil: [...base.fil, { type: "erreur", texte: arrete ? "Réponse arrêtée." : "Connexion perdue. Réessayez." }] };
      if (sansRisque) setReprise(corps);
    }
    arret.current = null;
    setEnCours(false);
    if (conv.current === porteur) {
      setEtat(final);
      garder(final);
    }
    setTimeout(() => saisie.current?.focus(), 30);
  }

  function envoyer(question: string) {
    const q = question.trim();
    if (!q || enCours || !iaActive) return;
    setTexte("");
    setMenu(false);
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
    conv.current = { id: null };
    setIdConv(null);
    setEtat(VIDE);
    setReprise(null);
    setTexte("");
    setMenu(false);
    saisie.current?.focus();
  }

  function ouvrirMenu(versRecherche = false) {
    setMenu(true);
    setRecherche("");
    // La liste gardée s’affiche tout de suite ; elle est relue derrière, pour suivre les autres appareils.
    setPanne(false);
    void lireHistorique<{ conversations: ConversationResumee[] }>()
      .then((r) => setListe(r.conversations))
      .catch(() => setPanne(true));
    if (versRecherche) setTimeout(() => champRecherche.current?.focus(), 50);
  }

  async function reprendre(id: string) {
    if (enCours || ouverture) return;
    if (id === idConv) {
      setMenu(false);
      return;
    }
    setOuverture(id);
    try {
      const { conversation: trouvee } = await lireHistorique<{ conversation: Etat | null }>(`?id=${encodeURIComponent(id)}`);
      if (!trouvee) {
        setListe((l) => (l ? l.filter((c) => c.id !== id) : l));
        return;
      }
      conv.current = { id };
      setIdConv(id);
      setEtat(trouvee);
      setReprise(null);
      setTexte("");
      setMenu(false);
      setTimeout(() => saisie.current?.focus(), 30);
    } catch {
      setPanne(true);
    } finally {
      setOuverture(null);
    }
  }

  const pastilles = (petites: boolean) =>
    SUGGESTIONS.map(({ texte: s, Icone }) => (
      <button
        key={s}
        type="button"
        disabled={enCours}
        onClick={() => envoyer(s)}
        className={`${PASTILLE} ${petites ? "shrink-0 min-h-[34px] max-sm:min-h-10 px-3 text-[12.5px]" : "min-h-10 px-3.5 text-[13px]"}`}
      >
        <Icone size={15} className="shrink-0 text-muted" aria-hidden />
        {s}
      </button>
    ));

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
          className={`print:hidden fixed z-[61] flex bg-surface text-ink overflow-hidden ${
            plein
              ? "inset-0"
              : "anim-echelle origin-bottom-right right-4 bottom-[84px] w-[min(420px,calc(100vw-32px))] h-[min(640px,calc(100dvh-110px))] max-sm:inset-0 max-sm:w-auto max-sm:h-auto max-sm:rounded-none max-sm:border-0 border border-line rounded-[var(--radius-l)] shadow-[0_22px_60px_-14px_rgba(15,29,44,0.5)]"
          }`}
        >
          {plein ? (
            <div className="max-sm:hidden w-14 shrink-0 flex flex-col items-center gap-1.5 py-2.5 bg-surface-2 border-r border-line">
              <button type="button" onClick={recommencer} disabled={enCours} title="Nouvelle conversation" aria-label="Nouvelle conversation" className={`${BOUTON_NU} hover:bg-surface-3`}>
                <MessageSquarePlus size={18} aria-hidden />
              </button>
              <button type="button" onClick={() => ouvrirMenu(true)} title="Rechercher" aria-label="Rechercher une conversation" className={`${BOUTON_NU} hover:bg-surface-3`}>
                <Search size={18} aria-hidden />
              </button>
              <button type="button" onClick={() => (menu ? setMenu(false) : ouvrirMenu())} title="Historique" aria-label="Historique" className={`${BOUTON_NU} hover:bg-surface-3`}>
                <History size={18} aria-hidden />
              </button>
            </div>
          ) : null}

          <div className="relative min-w-0 flex-1 flex flex-col">
            <div className={`relative z-[2] flex items-center gap-2.5 py-2.5 border-b border-line shrink-0 ${plein ? "pl-[18px] pr-3" : "pl-4 pr-2.5"}`}>
              <SigleAssistant size={28} />
              <button
                type="button"
                onClick={() => (menu ? setMenu(false) : ouvrirMenu())}
                aria-expanded={menu}
                aria-haspopup="true"
                title="Historique des conversations"
                className={`min-w-0 mr-auto -ml-1.5 inline-flex items-center gap-1.5 px-2 py-1.5 max-sm:min-h-11 rounded-[9px] border-0 text-ink text-[15px] font-semibold leading-tight text-left cursor-pointer transition-colors hover:bg-surface-2 ${menu ? "bg-surface-2" : "bg-transparent"}`}
              >
                <span className="truncate">{titre}</span>
                <ChevronDown size={15} className={`shrink-0 text-faint transition-transform ${menu ? "rotate-180" : ""}`} aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setPlein((p) => !p)}
                title={plein ? "Réduire" : "Plein écran"}
                aria-label={plein ? "Réduire" : "Plein écran"}
                className={`${BOUTON_NU} max-sm:hidden`}
              >
                {plein ? <Minimize2 size={17} aria-hidden /> : <Maximize2 size={17} aria-hidden />}
              </button>
              <button type="button" onClick={() => setOuvert(false)} title="Fermer" aria-label="Fermer" className={BOUTON_NU}>
                <X size={18} aria-hidden />
              </button>
              {menu ? (
                <div
                  className={`anim-glisse absolute top-full mt-1 left-2.5 p-2 flex flex-col gap-0.5 bg-surface border border-line rounded-xl shadow-[0_18px_40px_-16px_rgba(15,29,44,0.45)] ${plein ? "w-[340px] max-w-[calc(100%-20px)] sm:left-12" : "right-2.5"}`}
                >
                  <button type="button" onClick={recommencer} disabled={enCours} className={`${LIGNE_MENU} bg-transparent font-semibold hover:bg-surface-2 disabled:opacity-60`}>
                    <MessageSquarePlus size={17} className="shrink-0 text-muted" aria-hidden />
                    Nouvelle conversation
                  </button>
                  <label className="my-1 h-10 flex items-center gap-2.5 px-3 rounded-[9px] bg-surface-2 text-faint border border-transparent transition-colors focus-within:border-navy focus-within:bg-surface">
                    <Search size={15} className="shrink-0" aria-hidden />
                    <input
                      ref={champRecherche}
                      type="search"
                      value={recherche}
                      onChange={(e) => setRecherche(e.target.value)}
                      placeholder="Rechercher…"
                      aria-label="Rechercher une conversation"
                      className="champ-fondu min-w-0 flex-1 h-full border-0 bg-transparent text-ink text-[13.5px] max-sm:text-[16px] placeholder:text-faint"
                    />
                  </label>
                  <p className="m-0 mt-2 mb-1 px-2.5 text-[11.5px] font-semibold tracking-[0.1em] uppercase text-faint">Récent</p>
                  {lectureSeule ? <p className="m-0 px-2.5 pb-1.5 text-[12.5px] text-muted">Espace en lecture seule : les nouvelles conversations ne sont pas gardées.</p> : null}
                  {panne ? (
                    <p className="m-0 px-2.5 py-2 text-[13.5px] text-accent-strong" role="alert">
                      Historique indisponible. Réessayez.
                    </p>
                  ) : null}
                  {liste === null ? (
                    panne ? null : (
                      <p className="m-0 px-2.5 py-2 text-[13.5px] text-muted" role="status">
                        Chargement…
                      </p>
                    )
                  ) : trouvees.length === 0 ? (
                    panne ? null : <p className="m-0 px-2.5 py-2 text-[13.5px] text-muted">{cherche ? "Aucun résultat." : "Aucune conversation."}</p>
                  ) : (
                    <ul className="m-0 p-0 list-none flex flex-col gap-0.5 max-h-[min(320px,calc(100dvh-380px))] min-h-10 overflow-y-auto overscroll-contain" role="list">
                      {trouvees.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => void reprendre(c.id)}
                            disabled={enCours || ouverture !== null}
                            aria-current={c.id === idConv ? "true" : undefined}
                            className={`${LIGNE_MENU} ${c.id === idConv ? "bg-surface-2 font-semibold" : "bg-transparent hover:bg-surface-2"} ${ouverture === c.id ? "opacity-60" : ""}`}
                          >
                            <span className="min-w-0 flex-1 truncate">{c.titre}</span>
                            <time dateTime={c.majLe} className="shrink-0 text-[11.5px] font-normal text-faint">
                              {quandConversation(c.majLe)}
                            </time>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>

            {menu ? (
              <button type="button" aria-label="Fermer l’historique" tabIndex={-1} onClick={() => setMenu(false)} className="absolute inset-0 z-[1] border-0 bg-transparent cursor-default" />
            ) : null}

            <div className={`flex-1 min-h-0 overflow-y-auto overscroll-contain transition-opacity ${plein ? "px-3.5 sm:px-7 py-5" : "px-3.5 py-4"} ${menu ? "opacity-45" : ""}`}>
              <div
                className="min-h-full flex flex-col gap-1.5 [&>*:first-child]:mt-0"
                role="log"
                aria-live="polite"
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest("a")) return;
                  // Un lien mène à une page du back-office : on la laisse voir.
                  if (window.innerWidth < 640) setOuvert(false);
                  else setPlein(false);
                }}
              >
                {etat.fil.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center px-1 py-2">
                    <Mascotte taille={88} />
                    <h2 className="m-0 mt-4 text-[19px] font-semibold leading-tight">Bonjour {prenom}</h2>
                    <p className="m-0 mt-1 text-[14px] text-muted">{iaActive ? "Que puis-je faire pour vous ?" : "L’IA n’est pas encore branchée."}</p>
                    {iaActive ? <div className="mt-[18px] max-w-[560px] flex flex-wrap justify-center gap-2">{pastilles(false)}</div> : null}
                  </div>
                ) : (
                  etat.fil.map((b, i) => (
                    <Bulle key={i} bulle={b} suite={i > 0 && cote(etat.fil[i - 1]) === cote(b)} enCours={enCours} large={plein} decider={decider} />
                  ))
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
                  <Ligne suite={etat.fil.length > 0 && cote(etat.fil[etat.fil.length - 1]) === "ia"} large={plein}>
                    <div className="h-10 px-4 bg-surface-2 rounded-2xl flex items-center gap-1" role="status" aria-label="L’assistant réfléchit">
                      {[0, 150, 300].map((d) => (
                        <span key={d} className="w-1.5 h-1.5 rounded-full bg-faint motion-safe:animate-bounce" style={{ animationDelay: `${d}ms` }} />
                      ))}
                    </div>
                  </Ligne>
                ) : null}
                <div ref={fin} />
              </div>
            </div>

            {iaActive && etat.fil.length > 0 && !enAttente ? (
              <div
                className={`shrink-0 flex gap-2 pb-2.5 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${plein ? "flex-wrap px-3.5 sm:px-7" : "overflow-x-auto px-3"} ${menu ? "opacity-45" : ""}`}
              >
                {pastilles(true)}
              </div>
            ) : null}

            <form
              className={`shrink-0 bg-surface pt-0.5 pb-3 max-sm:pb-[max(12px,env(safe-area-inset-bottom))] ${plein ? "px-3.5 sm:px-7 sm:pb-4" : "px-3"}`}
              onSubmit={(e) => {
                e.preventDefault();
                envoyer(texte);
              }}
            >
              <div className="flex items-end gap-2 pl-3.5 pr-1 py-1 rounded-xl border border-line-champ bg-surface transition-[border-color,box-shadow] focus-within:border-navy focus-within:shadow-[0_0_0_3px_var(--navy-soft)] has-[textarea:disabled]:bg-surface-2">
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
                  style={{ maxHeight: HAUTEUR_SAISIE }}
                  className="champ-fondu flex-1 min-w-0 resize-none border-0 bg-transparent text-ink py-[7px] text-[14px] max-sm:text-[16px] leading-[1.45] placeholder:text-faint disabled:cursor-not-allowed"
                />
                {enCours && arretable ? (
                  <button
                    type="button"
                    onClick={() => arret.current?.abort()}
                    title="Arrêter"
                    aria-label="Arrêter la réponse"
                    className="w-9 h-9 rounded-[9px] bg-ink text-white flex items-center justify-center shrink-0 border-0 cursor-pointer"
                  >
                    <Square size={13} fill="currentColor" aria-hidden />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!iaActive || enCours || !texte.trim()}
                    aria-label="Envoyer"
                    className="w-9 h-9 rounded-[9px] bg-accent text-white flex items-center justify-center shrink-0 border-0 cursor-pointer transition-colors hover:bg-accent-strong disabled:bg-surface-3 disabled:text-faint disabled:cursor-default"
                  >
                    <ArrowUp size={18} aria-hidden />
                  </button>
                )}
              </div>
            </form>
          </div>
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

/** Une rangée de l’assistant, calée à gauche : sa pastille en tête de groupe, puis le contenu. */
function Ligne({ suite, large, children }: { suite: boolean; large: boolean; children: React.ReactNode }) {
  return (
    <div className={`anim-glisse flex items-start gap-2 ${large ? "sm:max-w-[min(66%,720px)]" : ""} ${suite ? "" : "mt-3"}`}>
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
  large,
  decider,
}: {
  bulle: BulleAgent;
  suite: boolean;
  enCours: boolean;
  large: boolean;
  decider: (toolUseId: string, approuve: boolean) => void;
}) {
  const texte = "text-[14px] leading-[1.5] [overflow-wrap:anywhere]";
  if (b.type === "moi") {
    return (
      <div
        className={`anim-glisse self-end max-w-[85%] px-3.5 py-2 bg-accent text-white rounded-2xl rounded-br-md whitespace-pre-line ${large ? "sm:max-w-[min(58%,640px)]" : ""} ${texte} ${suite ? "" : "mt-3"}`}
      >
        {b.texte}
      </div>
    );
  }
  if (b.type === "texte") {
    return (
      <Ligne suite={suite} large={large}>
        <div className={`px-3.5 py-2.5 bg-surface-2 rounded-2xl ${suite ? "" : "rounded-tl-md"} ${texte}`}>
          <Texte texte={b.texte} />
        </div>
      </Ligne>
    );
  }
  if (b.type === "erreur") {
    return (
      <Ligne suite={suite} large={large}>
        <p role="alert" className="m-0 px-3 py-2 rounded-xl bg-bad-soft text-bad flex gap-2 text-[13px] leading-[1.45] font-medium">
          <CircleAlert size={16} className="shrink-0 mt-px" aria-hidden /> {b.texte}
        </p>
      </Ligne>
    );
  }
  if (b.type === "resultat") {
    return (
      <Ligne suite={suite} large={large}>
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
    <Ligne suite={suite} large={large}>
      <div className={`w-full bg-surface border border-line rounded-xl overflow-hidden ${large ? "sm:max-w-[480px]" : ""}`}>
        <div className={`px-3.5 py-3 ${texte}`}>
          <p className="m-0 font-semibold">{titre}</p>
          {details.length ? (
            <div className="mt-1.5 text-[13px] text-muted">
              <Texte texte={details.join("\n")} />
            </div>
          ) : null}
        </div>
        {b.etat ? (
          <p className={`m-0 px-3.5 py-2 border-t border-line flex items-center gap-1.5 text-[12.5px] font-semibold ${b.etat === "confirmee" ? "text-success-strong" : "text-muted"}`}>
            {b.etat === "confirmee" ? <Check size={14} aria-hidden /> : b.etat === "corrigee" ? <PencilLine size={14} aria-hidden /> : <X size={14} aria-hidden />}
            {b.etat === "confirmee" ? "Confirmé" : b.etat === "corrigee" ? "À corriger" : "Annulé"}
          </p>
        ) : (
          <div className="px-3.5 py-2.5 border-t border-line flex gap-2">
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
