"use client";

import { useState, type MouseEvent } from "react";
import { Check, Pencil, Plus, Ticket, Trash2 } from "lucide-react";
import { INPUT } from "@/components/champ-style";
import { BILLETS_MAX, prixBillet } from "@/lib/billets-evenement";

// Un billet est « en saisie » (champs ouverts, bouton ✓ pour le valider) ou « validé » (une ligne, crayon pour le rouvrir).
// Dans les deux cas ses valeurs partent avec le formulaire de l'événement, dans le même ordre.
type Ligne = { cle: string; id: string; nom: string; prix: string; places: string; valide: boolean };

const BOUTON =
  "grid place-items-center w-10 h-10 shrink-0 rounded-[var(--radius-s)] border cursor-pointer";

function resume(l: Ligne) {
  const places = l.places === "" ? "places illimitées" : `${l.places} place${Number(l.places) > 1 ? "s" : ""}`;
  return `${prixBillet(Number(l.prix) || 0)} · ${places}`;
}

export function EditeurBillets({
  liste,
  initiaux,
  nomParDefaut,
}: {
  liste: "membres" | "public";
  initiaux: { id: string; nom: string; prix: number; places: number | null }[];
  nomParDefaut: string;
}) {
  const [lignes, setLignes] = useState<Ligne[]>(() =>
    (initiaux.length ? initiaux : [{ id: "", nom: nomParDefaut, prix: 0, places: null }]).map((b, i) => ({
      cle: `i${i}`,
      id: b.id,
      nom: b.nom,
      prix: String(b.prix),
      places: b.places === null ? "" : String(b.places),
      valide: true,
    })),
  );
  const maj = (cle: string, champs: Partial<Ligne>) =>
    setLignes((ls) => ls.map((l) => (l.cle === cle ? { ...l, ...champs } : l)));
  const retirer = (cle: string) => setLignes((ls) => ls.filter((x) => x.cle !== cle));

  // ✓ : les champs du billet doivent être bons (nom, prix, places) et son nom unique dans la liste
  const valider = (e: MouseEvent<HTMLButtonElement>, l: Ligne) => {
    const zone = e.currentTarget.closest("[data-billet]");
    const nom = zone?.querySelector<HTMLInputElement>(`input[name="billetNom-${liste}"]`);
    const doublon = lignes.some((x) => x.cle !== l.cle && x.nom.trim().toLowerCase() === l.nom.trim().toLowerCase());
    nom?.setCustomValidity(doublon ? "Un autre billet porte déjà ce nom." : "");
    const champs = zone ? Array.from(zone.querySelectorAll<HTMLInputElement>("input:not([type=hidden])")) : [];
    if (champs.every((c) => c.reportValidity())) maj(l.cle, { nom: l.nom.trim(), valide: true });
  };

  return (
    <div className="flex flex-col gap-2.5">
      {lignes.map((l) =>
        l.valide ? (
          <div key={l.cle} className="flex items-center gap-3 rounded-[var(--radius-s)] border border-line bg-surface px-3.5 py-2.5">
            <input type="hidden" name={`billetId-${liste}`} value={l.id} />
            <input type="hidden" name={`billetNom-${liste}`} value={l.nom} />
            <input type="hidden" name={`billetPrix-${liste}`} value={l.prix} />
            <input type="hidden" name={`billetPlaces-${liste}`} value={l.places} />
            <Ticket size={17} className="shrink-0 text-muted" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold text-ink truncate">{l.nom}</span>
              <span className="block text-[12.5px] text-muted">{resume(l)}</span>
            </span>
            <button
              type="button"
              onClick={() => maj(l.cle, { valide: false })}
              aria-label={`Modifier le billet ${l.nom}`}
              title="Modifier"
              className={`${BOUTON} border-line bg-surface text-muted hover:text-ink hover:border-faint`}
            >
              <Pencil size={15} />
            </button>
            {lignes.length > 1 ? (
              <button
                type="button"
                onClick={() => retirer(l.cle)}
                aria-label={`Retirer le billet ${l.nom}`}
                title="Retirer ce billet"
                className={`${BOUTON} border-line bg-surface text-muted hover:text-bad hover:border-bad`}
              >
                <Trash2 size={15} />
              </button>
            ) : null}
          </div>
        ) : (
          <div key={l.cle} data-billet className="rounded-[var(--radius-s)] border border-line bg-surface-2 p-3 flex flex-col gap-2.5">
            <input type="hidden" name={`billetId-${liste}`} value={l.id} />
            <label className="block">
              <span className="block text-[12px] font-semibold text-muted mb-1">Nom du billet</span>
              <input
                name={`billetNom-${liste}`}
                value={l.nom}
                onChange={(e) => {
                  e.target.setCustomValidity("");
                  maj(l.cle, { nom: e.target.value });
                }}
                required
                maxLength={60}
                placeholder="Ex. Standard, VIP"
                className={INPUT}
              />
            </label>
            <div className="flex items-end gap-2.5">
              <label className="block flex-1 min-w-0">
                <span className="block text-[12px] font-semibold text-muted mb-1">Prix ($)</span>
                <input
                  type="number"
                  name={`billetPrix-${liste}`}
                  value={l.prix}
                  onChange={(e) => maj(l.cle, { prix: e.target.value })}
                  min={0}
                  step={1}
                  inputMode="numeric"
                  className={INPUT}
                />
              </label>
              <label className="block flex-1 min-w-0">
                <span className="block text-[12px] font-semibold text-muted mb-1">Places</span>
                <input
                  type="number"
                  name={`billetPlaces-${liste}`}
                  value={l.places}
                  onChange={(e) => maj(l.cle, { places: e.target.value })}
                  min={1}
                  step={1}
                  inputMode="numeric"
                  placeholder="Illimité"
                  className={INPUT}
                />
              </label>
              <button
                type="button"
                onClick={(e) => valider(e, l)}
                aria-label={`Valider le billet ${l.nom || ""}`.trim()}
                title="Valider ce billet"
                className={`${BOUTON} border-success bg-success text-white hover:opacity-90`}
              >
                <Check size={17} strokeWidth={2.5} />
              </button>
              {lignes.length > 1 ? (
                <button
                  type="button"
                  onClick={() => retirer(l.cle)}
                  aria-label={`Retirer le billet ${l.nom || ""}`.trim()}
                  title="Retirer ce billet"
                  className={`${BOUTON} border-line bg-surface text-muted hover:text-bad hover:border-bad`}
                >
                  <Trash2 size={15} />
                </button>
              ) : null}
            </div>
            <span className="text-[12px] text-faint">{Number(l.prix) > 0 ? "Payant" : "Gratuit (0 $)"}</span>
          </div>
        ),
      )}
      {lignes.length < BILLETS_MAX ? (
        <button
          type="button"
          onClick={() => setLignes((ls) => [...ls, { cle: crypto.randomUUID(), id: "", nom: "", prix: "0", places: "", valide: false }])}
          className="btn-contour btn-contour-sm text-ink self-start"
        >
          <Plus size={14} /> Ajouter un billet
        </button>
      ) : null}
    </div>
  );
}
