import "server-only";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { courrielsActifs, envoyerCourriel, urlPublique } from "@/lib/courriel";
import { creerJeton } from "@/lib/jetons";
import { courrielInvitation } from "@/lib/modeles-courriels";
import { getCurrentUser } from "@/lib/session";

export const texte = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function journal(
  action: string,
  entite: string,
  entiteId: string,
  acteur: string,
  detail?: string,
) {
  await prisma.auditLog.create({
    data: { action, entite, entiteId, acteur, detail },
  });
}

export function revalideTout() {
  revalidatePath("/", "layout");
}

export async function acteurEquipe(): Promise<string> {
  return (await getCurrentUser("admin")).nom;
}

export function retourInterne(fd: FormData, defaut: string): string {
  const r = texte(fd, "retour");
  return r.startsWith("/") && !r.startsWith("//") ? r : defaut;
}

export async function tracerEquipe(
  estEquipe: boolean,
  memberId: string,
  retour: string,
  detail: string,
) {
  if (!estEquipe) return;
  await journal(
    "fiche_modifiee",
    "Member",
    memberId,
    await acteurDepuis(retour),
    detail,
  );
}

export async function acteurDepuis(retour: string): Promise<string> {
  return (
    await getCurrentUser(retour.startsWith("/admin") ? "admin" : "membre")
  ).nom;
}

export async function inviter(
  userId: string,
  email: string,
  nom: string,
  entreprise: string | null,
): Promise<boolean> {
  const base = await urlPublique("/auth/nouveau-mot-de-passe");
  const jeton = await creerJeton(userId, "invitation");
  return envoyerCourriel(
    courrielInvitation(email, nom, entreprise, `${base}?jeton=${jeton}`),
  );
}

export function suiteInvitation(envoyee: boolean, email: string): string {
  if (envoyee) return `invitation envoyée à ${email}`;
  return courrielsActifs()
    ? `l’invitation n’a pas pu partir vers ${email} : renvoyez-la depuis les contacts de la fiche`
    : "e-mails non configurés : le lien d’invitation est écrit dans le journal du serveur";
}

export const COMMENTAIRE_MAX = 2000;
