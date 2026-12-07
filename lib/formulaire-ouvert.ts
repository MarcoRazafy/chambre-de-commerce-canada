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
    if (isRedirectError(e)) return vers(getURLFromRedirectError(e));
    throw e;
  }
  return vers(repli);
}
