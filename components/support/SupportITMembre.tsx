"use client";

import { useRef, useState } from "react";
import { ChevronRight, CreditCard, FileText, Film, Headset, Image as ImageIcon, KeyRound, Wrench } from "lucide-react";
import { FilSupportGM, RedactionSupportGM } from "@/components/gm/SupportGM";
import { poids } from "@/components/messagerie/outils";
import { Card } from "@/components/ui";
import { jourLisible } from "@/lib/enums";
import type { MessageSupport } from "@/lib/support";
import type { ResultatEnvoi } from "@/lib/support-it";

const SUJETS = [
  { libelle: "Connexion à mon compte", amorce: "Connexion à mon compte : ", Icone: KeyRound },
  { libelle: "Paiement en ligne", amorce: "Paiement en ligne : ", Icone: CreditCard },
  { libelle: "Autre problème technique", amorce: "Problème technique : ", Icone: Wrench },
];
const ICONE_PIECE = { image: ImageIcon, video: Film, pdf: FileText };

export function SupportITMembre({
  messages,
  envoyer,
}: {
  messages: MessageSupport[];
  envoyer: (avant: ResultatEnvoi | null, formData: FormData) => Promise<ResultatEnvoi>;
}) {
  const [texte, setTexte] = useState("");
  const conversation = useRef<HTMLDivElement>(null);

  const choisir = (amorce: string) => {
    const reste = SUJETS.reduce((t, s) => (t.startsWith(s.amorce) ? t.slice(s.amorce.length) : t), texte);
    setTexte(amorce + reste);
    requestAnimationFrame(() => {
      const zone = conversation.current?.querySelector("textarea");
      if (!zone) return;
      zone.focus();
      zone.setSelectionRange(zone.value.length, zone.value.length);
    });
  };

  const fichiers = messages
    .flatMap((m) => m.pieces.map((p) => ({ ...p, envoyeLe: m.envoyeLe, qui: m.moi ? "vous" : m.de })))
    .reverse();

  return (
    <div className="grid gap-4 items-start lg:grid-cols-[minmax(0,1fr)_320px]">
      <div ref={conversation} className="min-w-0">
        <Card className="p-0 overflow-hidden flex flex-col h-[calc(100vh-260px)] min-h-[460px]">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-line shrink-0">
            <span className="w-9 h-9 rounded-[9px] bg-surface-3 text-muted flex items-center justify-center shrink-0">
              <Headset size={18} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold truncate">Support IT</div>
              <div className="text-[12px] text-muted truncate">L’Alliée Virtuelle · problème technique, connexion, paiement en ligne</div>
            </div>
          </div>
          {messages.length ? (
            <FilSupportGM messages={messages} cote="membre" sobre />
          ) : (
            <p className="m-0 flex-1 flex items-center justify-center px-6 text-center text-[13.6px] text-muted">
              Décrivez le problème : l’équipe technique vous répond ici.
            </p>
          )}
          <RedactionSupportGM action={envoyer} placeholder="Écrire au Support IT…" sobre valeur={texte} changer={setTexte} />
        </Card>
      </div>

      <div className="flex flex-col gap-4 min-w-0">
        <Card className="px-5 py-[18px]">
          <h2 className="m-0 text-[17px]">Sujets fréquents</h2>
          <ul className="list-none p-0 mt-2.5 -mx-2 -mb-1.5">
            {SUJETS.map(({ libelle, amorce, Icone }) => (
              <li key={libelle}>
                <button
                  type="button"
                  onClick={() => choisir(amorce)}
                  className="w-full min-h-11 flex items-center gap-3 px-2 rounded-[9px] border-0 bg-transparent text-left text-[13.6px] font-semibold text-ink cursor-pointer hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-navy"
                >
                  <Icone size={16} className="text-faint shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1">{libelle}</span>
                  <ChevronRight size={15} className="text-faint shrink-0" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </Card>

        {fichiers.length ? (
          <Card className="px-5 py-[18px]">
            <h2 className="m-0 text-[17px] flex items-baseline gap-2">
              Fichiers échangés <span className="text-[12.6px] font-semibold text-faint">{fichiers.length}</span>
            </h2>
            <ul className="list-none p-0 m-0 mt-2.5 divide-y divide-line max-h-[300px] overflow-y-auto">
              {fichiers.map((f) => {
                const Icone = ICONE_PIECE[f.type];
                return (
                  <li key={f.id}>
                    <a
                      href={`/membre/support-it/pieces/${f.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 py-2.5 no-underline text-ink hover:[&_b]:underline focus-visible:outline-2 focus-visible:outline-navy"
                    >
                      <span className="w-9 h-9 rounded-[9px] bg-surface-3 text-muted flex items-center justify-center shrink-0">
                        <Icone size={17} aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <b className="block text-[13px] font-semibold [overflow-wrap:anywhere]">{f.nom}</b>
                        <span className="block text-[12px] text-muted">
                          {poids(f.taille)} · {jourLisible(f.envoyeLe)} · {f.qui}
                        </span>
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
