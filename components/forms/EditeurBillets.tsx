"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { INPUT } from "@/components/champ-style";
import { BILLETS_MAX } from "@/lib/billets-evenement";

type Ligne = { cle: string; id: string; nom: string; prix: string; places: string };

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
    })),
  );
  const changer = (cle: string, champ: "nom" | "prix" | "places", valeur: string) =>
    setLignes((ls) => ls.map((l) => (l.cle === cle ? { ...l, [champ]: valeur } : l)));

  return (
    <div className="flex flex-col gap-2.5">
      {lignes.map((l) => (
        <div key={l.cle} className="rounded-[var(--radius-s)] border border-line bg-surface-2 p-3 flex flex-col gap-2.5">
          <input type="hidden" name={`billetId-${liste}`} value={l.id} />
          <label className="block">
            <span className="block text-[12px] font-semibold text-muted mb-1">Nom du billet</span>
            <input
              name={`billetNom-${liste}`}
              value={l.nom}
              onChange={(e) => changer(l.cle, "nom", e.target.value)}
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
                onChange={(e) => changer(l.cle, "prix", e.target.value)}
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
                onChange={(e) => changer(l.cle, "places", e.target.value)}
                min={1}
                step={1}
                inputMode="numeric"
                placeholder="Illimité"
                className={INPUT}
              />
            </label>
            {lignes.length > 1 ? (
              <button
                type="button"
                onClick={() => setLignes((ls) => ls.filter((x) => x.cle !== l.cle))}
                aria-label={`Retirer le billet ${l.nom || ""}`.trim()}
                title="Retirer ce billet"
                className="grid place-items-center w-10 h-10 shrink-0 rounded-[var(--radius-s)] border border-line bg-surface text-muted hover:text-bad hover:border-bad cursor-pointer"
              >
                <Trash2 size={15} />
              </button>
            ) : null}
          </div>
          <span className="text-[12px] text-faint">{Number(l.prix) > 0 ? "Payant" : "Gratuit (0 $)"}</span>
        </div>
      ))}
      {lignes.length < BILLETS_MAX ? (
        <button
          type="button"
          onClick={() => setLignes((ls) => [...ls, { cle: crypto.randomUUID(), id: "", nom: "", prix: "0", places: "" }])}
          className="btn-contour btn-contour-sm text-ink self-start"
        >
          <Plus size={14} /> Ajouter un billet
        </button>
      ) : null}
    </div>
  );
}
