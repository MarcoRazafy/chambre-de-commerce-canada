import type { Billet } from "@/lib/billets-evenement";
import type { CanchamEvent, EventFormat } from "@/lib/types";

const BILLET = {
  type: "object",
  properties: {
    nom: { type: "string" },
    prix: { type: "integer" },
    places: { type: "integer" },
  },
  required: ["nom", "prix", "places"],
  additionalProperties: false,
} as const;

export const SCHEMA_BROUILLON = {
  type: "object",
  properties: {
    titre: { type: "string" },
    date: { type: "string" },
    debut: { type: "string" },
    fin: { type: "string" },
    format: { type: "string", enum: ["Présentiel", "Webinaire", "Hybride"] },
    lieu: { type: "string" },
    capacite: { type: "integer" },
    description: { type: "string" },
    pourQui: { type: "string" },
    ouvertAuPublic: { type: "boolean" },
    billetsMembres: { type: "array", items: BILLET },
    billetsPublic: { type: "array", items: BILLET },
    programme: {
      type: "array",
      items: {
        type: "object",
        properties: { heure: { type: "string" }, titre: { type: "string" }, detail: { type: "string" } },
        required: ["heure", "titre", "detail"],
        additionalProperties: false,
      },
    },
    manques: { type: "array", items: { type: "string" } },
  },
  required: ["titre", "date", "debut", "fin", "format", "lieu", "capacite", "description", "pourQui", "ouvertAuPublic", "billetsMembres", "billetsPublic", "programme", "manques"],
  additionalProperties: false,
} as const;

export type BrouillonEvenement = Partial<CanchamEvent> & {
  billets: { membres: Billet[]; public: Billet[] };
  manques: string[];
};

const FORMATS: EventFormat[] = ["Présentiel", "Webinaire", "Hybride"];
const texte = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const heure = (v: unknown) => {
  const t = texte(v, 5);
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : "";
};
const entier = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : 0);

function jour(v: unknown): string {
  const t = texte(v, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return "";
  const d = new Date(`${t}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t ? t : "";
}

function billets(v: unknown): Billet[] {
  if (!Array.isArray(v)) return [];
  const vus = new Set<string>();
  const liste: Billet[] = [];
  for (const b of v.slice(0, 10)) {
    const nom = texte((b as { nom?: unknown })?.nom, 60);
    if (!nom || vus.has(nom.toLowerCase())) continue;
    vus.add(nom.toLowerCase());
    const places = entier((b as { places?: unknown }).places);
    liste.push({ id: "", nom, prix: Math.max(0, entier((b as { prix?: unknown }).prix)), places: places > 0 ? places : null, restantes: null });
  }
  return liste;
}

export function normaliserBrouillon(brut: unknown): BrouillonEvenement {
  const o = (brut && typeof brut === "object" ? brut : {}) as Record<string, unknown>;
  const format = FORMATS.includes(o.format as EventFormat) ? (o.format as EventFormat) : "Présentiel";
  const debut = heure(o.debut);
  const fin = debut ? heure(o.fin) : "";
  const cap = entier(o.capacite);
  const publique = o.ouvertAuPublic !== false;
  const membres = billets(o.billetsMembres);
  const publics = publique ? billets(o.billetsPublic) : [];
  const programme = Array.isArray(o.programme)
    ? o.programme
        .slice(0, 10)
        .map((e) => ({ heure: heure((e as { heure?: unknown })?.heure), titre: texte((e as { titre?: unknown })?.titre, 120), detail: texte((e as { detail?: unknown })?.detail, 300) }))
        .filter((e) => e.titre)
    : [];
  return {
    titre: texte(o.titre, 120),
    date: jour(o.date),
    debut: debut || null,
    fin: fin && fin > debut ? fin : null,
    format,
    lieu: texte(o.lieu, 160),
    cap: cap >= 1 && cap <= 100_000 ? cap : 80,
    desc: typeof o.description === "string" ? o.description.trim().slice(0, 3000) : "",
    pourQui: texte(o.pourQui, 300) || null,
    public: publique,
    programme,
    billets: {
      membres: membres.length ? membres : [{ id: "", nom: "Standard", prix: 0, places: null, restantes: null }],
      public: publique && !publics.length ? [{ id: "", nom: "Standard", prix: 0, places: null, restantes: null }] : publics,
    },
    manques: Array.isArray(o.manques) ? o.manques.map((m) => texte(m, 160)).filter(Boolean).slice(0, 8) : [],
  };
}
