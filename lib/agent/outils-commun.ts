import "server-only";

import type Anthropic from "@anthropic-ai/sdk";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { getURLFromRedirectError } from "next/dist/client/components/redirect";
import { prisma } from "@/lib/db";

export type Schema = Anthropic.Beta.BetaTool["input_schema"];
export type Entree = Record<string, unknown>;
export type ResultatAction = { ok: boolean; message: string; lien?: string };
/** Un outil de l’assistant : « lire » pour une lecture, « resumer » et « executer » pour une action à confirmer. */
export type Outil = {
  nom: string;
  description: string;
  schema: Schema;
  lire?: (e: Entree) => Promise<unknown>;
  resumer?: (e: Entree) => Promise<string>;
  executer?: (e: Entree) => Promise<ResultatAction>;
};

/** Tous les champs sont obligatoires : une valeur vide (texte vide, 0, liste vide) veut dire « sans objet » ou « inchangé ». */
export const objet = (properties: Record<string, unknown>): Schema => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
export const chaine = (description: string) => ({ type: "string", description });
export const nombre = (description: string) => ({ type: "integer", description });
export const choix = (valeurs: string[], description?: string) => ({ type: "string", enum: valeurs, ...(description ? { description } : {}) });
export const liste = (items: unknown, description: string) => ({ type: "array", items, description });

export const t = (v: unknown) => (typeof v === "string" ? v.trim() : "");
export const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);
export const jour = (d: Date) => d.toISOString().slice(0, 10);
export const LOT_MAX = 50;
export const ids = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map(t).filter(Boolean))].slice(0, LOT_MAX);
export const textes = (v: unknown) => (Array.isArray(v) ? v : []).map(t).filter(Boolean);
export const extrait = (texte: string, max = 140) => (texte.length > max ? `${texte.slice(0, max - 1).trimEnd()}…` : texte);

export const definition = (o: Outil, strict: boolean): Anthropic.Beta.BetaTool => ({
  name: o.nom,
  description: o.description,
  input_schema: o.schema,
  ...(strict ? { strict: true } : {}),
});

/** Appelle une action du back-office et lit son message de retour (elle répond par une redirection). */
export async function appeler(action: (fd: FormData) => Promise<unknown>, champs: [string, string][]): Promise<ResultatAction> {
  const fd = new FormData();
  for (const [k, v] of champs) fd.append(k, v);
  try {
    await action(fd);
    return { ok: true, message: "C’est fait." };
  } catch (err) {
    if (!isRedirectError(err)) throw err;
    const url = new URL(getURLFromRedirectError(err), "http://x");
    const message = url.searchParams.get("msg") ?? "C’est fait.";
    const ok = url.searchParams.get("ton") !== "erreur";
    url.searchParams.delete("msg");
    url.searchParams.delete("ton");
    return { ok, message, lien: ok ? `${url.pathname}${url.search}` : undefined };
  }
}

export async function nomsMembres(liste: string[]): Promise<Map<string, string>> {
  const ms = liste.length ? await prisma.member.findMany({ where: { id: { in: liste } }, select: { id: true, nom: true } }) : [];
  return new Map(ms.map((m) => [m.id, m.nom]));
}

export const enumeration = (noms: string[], max = 8) => [...noms.slice(0, max).map((x) => `- ${x}`), ...(noms.length > max ? [`- et ${noms.length - max} de plus`] : [])].join("\n");

/** La même action sur plusieurs fiches, l’une après l’autre : un échec n’arrête pas les suivantes. */
export async function enLot(cibles: { id: string; nom: string }[], faire: (id: string) => Promise<ResultatAction>, lien?: string): Promise<ResultatAction> {
  if (!cibles.length) return { ok: false, message: "Aucune fiche à traiter." };
  const echecs: string[] = [];
  for (const c of cibles) {
    try {
      const r = await faire(c.id);
      if (!r.ok) echecs.push(`${c.nom} (${r.message})`);
    } catch (e) {
      console.error("[agent] lot", c.id, e);
      echecs.push(`${c.nom} (erreur)`);
    }
  }
  const faits = cibles.length - echecs.length;
  const bilan = `${faits} sur ${cibles.length} : fait.`;
  return { ok: faits > 0, message: echecs.length ? `${bilan} Non fait : ${extrait(echecs.join(" ; "), 400)}` : bilan, lien: faits > 0 ? lien : undefined };
}
