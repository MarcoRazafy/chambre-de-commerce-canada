"use server";

import Anthropic from "@anthropic-ai/sdk";
import { exigerEquipe } from "@/lib/autorisations";
import { jourDans, mentionFuseau } from "@/lib/fuseau";
import { getFuseau } from "@/lib/fuseau-chambre";
import { normaliserBrouillon, SCHEMA_BROUILLON, type BrouillonEvenement } from "@/lib/ia-evenement-base";
import { getProfilChambre } from "@/lib/profil-chambre";

const TYPES_IMAGE = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
const POIDS_MAX = 10 * 1024 * 1024;

export async function iaBranchee(): Promise<boolean> {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export async function preparerEvenementIA(
  formData: FormData,
): Promise<{ ok: true; brouillon: BrouillonEvenement } | { ok: false; erreur: string }> {
  await exigerEquipe();
  if (!(await iaBranchee())) return { ok: false, erreur: "L’IA n’est pas encore branchée." };

  const demande = String(formData.get("demande") ?? "").trim().slice(0, 4000);
  const fichier = formData.get("fichier");
  const joint = fichier instanceof File && fichier.size > 0 ? fichier : null;
  if (!demande && !joint) return { ok: false, erreur: "Décrivez l’événement, ou joignez une affiche." };
  if (joint && joint.size > POIDS_MAX) return { ok: false, erreur: "Le fichier dépasse 10 Mo." };

  const contenu: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (joint) {
    const data = Buffer.from(await joint.arrayBuffer()).toString("base64");
    if (joint.type === "application/pdf") {
      contenu.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data } });
    } else if ((TYPES_IMAGE as readonly string[]).includes(joint.type)) {
      contenu.push({ type: "image", source: { type: "base64", media_type: joint.type as (typeof TYPES_IMAGE)[number], data } });
    } else {
      return { ok: false, erreur: "Joignez une image (PNG, JPEG, WebP) ou un PDF." };
    }
  }
  contenu.push({ type: "text", text: demande || "Prépare l’événement décrit dans le fichier joint." });

  const [profil, fuseau] = await Promise.all([getProfilChambre(), getFuseau()]);
  const aujourdhui = jourDans(new Date(), fuseau);
  const system = [
    `Tu aides l’équipe de la Chambre « ${profil.nom} » à préparer un événement à partir de sa demande (texte, affiche ou PDF).`,
    `Aujourd’hui : ${aujourdhui}. Les heures sont à l’${mentionFuseau(fuseau)}.`,
    "Remplis seulement ce qui est donné ou se déduit clairement (ex. « vendredi prochain »). N’invente ni intervenant, ni prix, ni lieu.",
    "Date au format AAAA-MM-JJ, heures au format HH:MM ; laisse vide ce qui est inconnu. Sans heure de fin, propose-en une raisonnable.",
    "Titre court et clair. Description chaleureuse de 2 à 4 phrases, en français, sans répéter la date ni le lieu.",
    "Prix en dollars entiers, 0 = gratuit ; places 0 = sans limite. Sans précision, un billet « Standard » gratuit pour les membres.",
    "Programme : quelques étapes seulement si les horaires le permettent, sinon une liste vide.",
    "Dans « manques », liste en quelques mots ce qu’il faudra vérifier ou compléter (heure de fin proposée, lieu absent…).",
  ].join("\n");

  try {
    const client = new Anthropic();
    const reponse = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{ role: "user", content: contenu }],
      output_config: { format: { type: "json_schema", schema: SCHEMA_BROUILLON } },
    });
    if (reponse.stop_reason === "refusal") return { ok: false, erreur: "L’IA n’a pas pu préparer cet événement. Reformulez la demande." };
    const bloc = reponse.content.find((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text");
    if (!bloc) return { ok: false, erreur: "L’IA n’a rien renvoyé. Réessayez." };
    return { ok: true, brouillon: normaliserBrouillon(JSON.parse(bloc.text)) };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, erreur: "La clé de l’IA est refusée : vérifiez ANTHROPIC_API_KEY." };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, erreur: "L’IA est très sollicitée : réessayez dans une minute." };
    if (e instanceof Anthropic.APIError) return { ok: false, erreur: "L’IA est indisponible pour le moment. Réessayez plus tard." };
    if (e instanceof SyntaxError) return { ok: false, erreur: "La réponse de l’IA était illisible. Réessayez." };
    throw e;
  }
}
