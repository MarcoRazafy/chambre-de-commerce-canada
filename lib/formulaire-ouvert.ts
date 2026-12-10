import "server-only";

import type { NextRequest } from "next/server";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { getURLFromRedirectError } from "next/dist/client/components/redirect";

function memeOrigine(requete: NextRequest): boolean {
  const site = requete.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origine = requete.headers.get("origin");
  if (!origine) return true;
  const hote = requete.headers.get("x-forwarded-host") ?? requete.headers.get("host");
  try {
    return new URL(origine).host === hote;
  } catch {
    return false;
  }
}

const vers = (adresse: string) => new Response(null, { status: 303, headers: { location: adresse, "cache-control": "no-store" } });

function autreAdresse(adresse: string, requete: NextRequest): boolean {
  if (!/^https?:\/\//i.test(adresse)) return false;
  try {
    return new URL(adresse).host !== (requete.headers.get("x-forwarded-host") ?? requete.headers.get("host"));
  } catch {
    return false;
  }
}

const echapper = (x: string) => x.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Vers une autre adresse (l’espace des membres, une autre Chambre) : la politique de sécurité (form-action 'self') bloque
 * la redirection d’un formulaire hors de l’adresse ; une page qui repart aussitôt n’est pas un formulaire, elle passe.
 */
function versAilleurs(adresse: string): Response {
  const a = echapper(adresse);
  return new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${a}"><title>Redirection</title></head><body><a href="${a}">Continuer</a></body></html>`, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

/**
 * Formulaire classique (POST, sans action serveur) pour ce qui doit marcher même quand l’espace est en lecture seule,
 * bloqué ou suspendu (déconnexion, changement de compte) : le proxy ne coupe que les actions serveur.
 * La redirection de l’action devient un 303, pour que le navigateur ouvre la page suivante en GET.
 */
export async function formulaireOuvert(requete: NextRequest, action: (donnees: FormData) => Promise<unknown>, repli = "/auth"): Promise<Response> {
  if (!memeOrigine(requete)) return new Response("Origine refusée.", { status: 403 });
  try {
    await action(await requete.formData());
  } catch (e) {
    if (isRedirectError(e)) {
      const adresse = getURLFromRedirectError(e);
      return autreAdresse(adresse, requete) ? versAilleurs(adresse) : vers(adresse);
    }
    throw e;
  }
  return vers(repli);
}
