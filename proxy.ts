import { NextResponse, type NextRequest } from "next/server";
import { MESSAGE_AVANT_PAIEMENT, ouvertAvantPaiement } from "@/lib/acces-paiement";
import { lireSession, NOM_COOKIE, sessionPerimee, sessionRemplacee } from "@/lib/auth";
import { lireSessionGM, NOM_COOKIE_GM } from "@/lib/auth-gm";
import { lireVisite, NOM_COOKIE_VISITE } from "@/lib/visite-gm";
import { adresseSitePlateforme } from "@/lib/adresse-chambre";
import { chambreDuSlug, etatChambre, resoudreHote } from "@/lib/chambre-courante";
import { fonctionDuChemin } from "@/lib/fonctions-plateforme";
import { estHoteGM, estHotePlateforme, SOUS_DOMAINE_ESPACE, type EspacePartage } from "@/lib/hote-chambre";
import { lireChambreChoisie, NOM_COOKIE_CHAMBRE_CHOISIE, scellerChambreChoisie } from "@/lib/signature";
import { prismaSysteme as prisma } from "@/lib/db";
import { isAccessLocked, PAGES_TOUJOURS_OUVERTES, RETARD_BLOCAGE_JOURS } from "@/lib/membership";
import { delaiValide, restrictionValide } from "@/lib/delais";
import type { Member } from "@/lib/types";
import { couleur } from "@/lib/couleurs";
import { introuvable as illustrationIntrouvable, retard, suspendu } from "@/lib/illustrations";

const TOUJOURS_OUVERT = PAGES_TOUJOURS_OUVERTES;
const REPLI = "/membre/profil";
const CONNEXION = "/auth";

const DOMAINE = process.env.DOMAINE_PRINCIPAL?.trim().toLowerCase() || null;

function versDomainePrincipal(request: NextRequest): NextResponse | null {
  if (!DOMAINE) return null;
  const hote = (
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    ""
  )
    .toLowerCase()
    .split(":")[0];
  if (
    !hote ||
    hote === DOMAINE ||
    hote === "localhost" ||
    hote.endsWith(".localhost") ||
    /^[\d.]+$/.test(hote)
  ) {
    return null;
  }

  const url = request.nextUrl.clone();
  url.protocol = "https:";
  url.host = DOMAINE;
  url.port = "";
  return NextResponse.redirect(url, 308);
}

const ACCUEIL: Record<string, string> = {
  membre: "/membre",
  admin: "/admin",
  visiteur: CONNEXION,
};

const ROUGE = "#ad0707";
// Icône « carte bancaire » (lucide) du lien vers l'abonnement
const ICONE_ABONNEMENT =
  '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/><path d="M6 14h2"/></svg>';

type PageCourte = {
  titre: string;
  texte: string;
  status: number;
  illustration: string;
  couleur?: string | null;
  lien?: { href: string; libelle: string };
};

const pageCourte = ({ titre, texte, status, illustration, couleur: c, lien }: PageCourte) => {
  const accent = couleur(c) ?? ROUGE;
  return new NextResponse(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titre}</title><style>a:hover{background:rgba(15,29,44,.06)}</style></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f5f7fa;color:#13243a"><main style="text-align:center;padding:32px 20px"><div aria-hidden="true" style="width:min(300px,72vw);margin:0 auto 28px;color:${accent}">${illustration}</div><h1 style="font-size:22px;font-weight:700;margin:0 0 8px">${titre}</h1><p style="font-size:15px;margin:0;color:#4f6072">${texte}</p>${lien ? `<a href="${lien.href}" aria-label="${lien.libelle}" title="${lien.libelle}" style="display:inline-grid;place-items:center;width:48px;height:48px;margin-top:14px;border-radius:50%;color:${accent}">${ICONE_ABONNEMENT}</a>` : ""}</main></body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );
};
const introuvable = () =>
  pageCourte({ titre: "Espace introuvable", texte: "Vérifiez l’adresse.", status: 404, illustration: illustrationIntrouvable });

/** Espace suspendu ou bloqué pour retard de paiement : l'illustration et le bouton prennent la couleur de la Chambre */
async function espaceBloque(chambreId: string, motif: "suspendu" | "retard", chemin: string) {
  let principale: string | null = null;
  try {
    const p = await prisma.profilChambre.findUnique({ where: { chambreId }, select: { couleurPrincipale: true } });
    principale = p?.couleurPrincipale ?? null;
  } catch {
    principale = null;
  }
  return pageCourte({
    titre: motif === "suspendu" ? "Espace suspendu" : "Paiement en retard",
    texte: "Revenez plus tard.",
    status: 403,
    illustration: motif === "suspendu" ? suspendu : retard,
    couleur: principale,
    lien: chemin.startsWith("/admin") ? { href: "/admin/abonnement?onglet=factures", libelle: "Abonnement" } : undefined,
  });
}

const estGM = (chemin: string) => chemin === "/gm" || chemin.startsWith("/gm/");
const estSitePlateforme = (chemin: string) => chemin === "/plateforme" || chemin.startsWith("/plateforme/");

const OUVERT_SI_SUSPENDUE = (chemin: string) =>
  ["/auth", "/auth/choisir", "/auth/entree", "/auth/entree-gm", "/auth/mot-de-passe-oublie", "/auth/nouveau-mot-de-passe", "/auth/deconnexion", "/auth/basculer"].includes(chemin) ||
  chemin === "/admin/abonnement" ||
  chemin.startsWith("/admin/abonnement/");

/** Le membre connecté, avec le délai de retard et la restriction choisis par sa Chambre */
async function vueMembre(memberId: string | null, chambreId: string): Promise<Member | null> {
  if (!memberId) return null;
  const m = await prisma.member.findUnique({ where: { id: memberId }, select: { statut: true, retardDepuis: true, jamaisRestreint: true } });
  if (!m) return null;
  const regles = m.statut === "en_retard" && !m.jamaisRestreint
    ? await prisma.profilChambre.findUnique({ where: { chambreId }, select: { delaiBlocage: true, restrictionRetard: true } })
    : null;
  return {
    statut: m.statut,
    retardDepuis: m.retardDepuis ? m.retardDepuis.toISOString().slice(0, 10) : null,
    blocageJours: delaiValide(regles?.delaiBlocage, RETARD_BLOCAGE_JOURS),
    restriction: restrictionValide(regles?.restrictionRetard),
    jamaisRestreint: m.jamaisRestreint,
  } as Member;
}

const GM_SANS_SESSION = new Set(["/gm/connexion", "/gm/mot-de-passe-oublie", "/gm/nouveau-mot-de-passe"]);

function proxyGM(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const url = (chemin: string, params?: Record<string, string>) => {
    const u = request.nextUrl.clone();
    u.pathname = chemin;
    u.search = new URLSearchParams(params).toString();
    return u;
  };
  if (pathname === "/") return NextResponse.redirect(url("/gm"));
  if (/\.[a-z0-9]+$/i.test(pathname)) return NextResponse.next();
  if (!estGM(pathname)) return introuvable();
  if (GM_SANS_SESSION.has(pathname)) return NextResponse.next();
  if (!lireSessionGM(request.cookies.get(NOM_COOKIE_GM)?.value)) {
    return NextResponse.redirect(url("/gm/connexion", { suite: `${pathname}${search}` }));
  }
  return NextResponse.next();
}

function proxyPlateforme(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  if (estSitePlateforme(pathname) || /\.[a-z0-9]+$/i.test(pathname)) return NextResponse.next();
  const url = request.nextUrl.clone();
  if (pathname === "/auth") {
    url.pathname = "/connexion";
    url.search = "";
    return NextResponse.redirect(url);
  }
  url.pathname = pathname === "/" ? "/plateforme" : `/plateforme${pathname}`;
  return NextResponse.rewrite(url);
}

const PROTEGE = ["/admin", "/membre", "/demarrage", "/bienvenue"];
const DE_L_EQUIPE = (chemin: string) => ["/admin", "/demarrage"].some((p) => chemin === p || chemin.startsWith(`${p}/`));

async function proxyPartage(request: NextRequest, espace: EspacePartage): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const vers = (chemin: string, params?: Record<string, string>) => {
    const url = request.nextUrl.clone();
    url.pathname = chemin;
    url.search = new URLSearchParams(params).toString();
    return NextResponse.redirect(url);
  };
  const versEspace = (autre: EspacePartage) => {
    const hote = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim() || request.nextUrl.protocol.replace(":", "");
    return NextResponse.redirect(`${proto}://${SOUS_DOMAINE_ESPACE[autre]}.${hote.slice(hote.indexOf(".") + 1)}${pathname}${search}`);
  };
  const versSite = (chemin: string) => NextResponse.redirect(`${adresseSitePlateforme() ?? request.nextUrl.origin}${chemin}`);

  const slug = pathname.startsWith("/auth") && espace === "client" ? (request.nextUrl.searchParams.get("chambre")?.trim().toLowerCase() ?? "") : "";
  let choisie: string | null = null;
  if (slug) {
    choisie = /^[a-z0-9-]{1,63}$/.test(slug) ? await chambreDuSlug(slug) : null;
    if (!choisie && pathname === "/auth/inscription") return versSite("/devenir-membre");
  }
  const avecChoix = () => {
    if (!choisie) return NextResponse.next();
    const valeur = scellerChambreChoisie(choisie);
    request.cookies.set(NOM_COOKIE_CHAMBRE_CHOISIE, valeur);
    const reponse = NextResponse.next({ request: { headers: new Headers(request.headers) } });
    reponse.cookies.set(NOM_COOKIE_CHAMBRE_CHOISIE, valeur, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/auth",
      maxAge: 2 * 60 * 60,
    });
    return reponse;
  };

  if (pathname === "/auth/inscription") {
    if (espace !== "client") return versEspace("client");
    if (!choisie && !lireChambreChoisie(request.cookies.get(NOM_COOKIE_CHAMBRE_CHOISIE)?.value)) return versSite("/devenir-membre");
    return avecChoix();
  }
  if (choisie) return avecChoix();

  if (!PROTEGE.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();

  const attendu: EspacePartage = DE_L_EQUIPE(pathname) ? "equipe" : "client";
  if (attendu !== espace) return versEspace(attendu);

  const session = lireSession(request.cookies.get(NOM_COOKIE)?.value);
  const user = session
    ? await prisma.user.findUnique({ where: { id: session.userId }, select: { role: true, memberId: true, motDePasseModifieLe: true, sessionActive: true, chambreId: true } })
    : null;
  if (!session || !user || sessionPerimee(session, user.motDePasseModifieLe)) {
    const reponse = vers(CONNEXION, { suite: `${pathname}${search}` });
    if (session) reponse.cookies.delete(NOM_COOKIE);
    return reponse;
  }
  if (sessionRemplacee(session, user)) {
    const reponse = vers(CONNEXION, { appareil: "1" });
    reponse.cookies.delete(NOM_COOKIE);
    return reponse;
  }

  const ici = await etatChambre(user.chambreId);
  if (!ici) return introuvable();
  if (ici.suspendue && !OUVERT_SI_SUSPENDUE(pathname)) return espaceBloque(user.chambreId, "suspendu", pathname);
  if (ici.restriction === "blocage" && !OUVERT_SI_SUSPENDUE(pathname)) return espaceBloque(user.chambreId, "retard", pathname);
  if (ici.restriction === "lecture" && request.method === "POST" && request.headers.has("next-action") && !OUVERT_SI_SUSPENDUE(pathname)) {
    return new NextResponse("Espace en lecture seule : une facture de l’abonnement attend son paiement.", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  const espaceDuChemin = pathname.startsWith("/admin") ? "admin" : pathname.startsWith("/membre") ? "membre" : null;
  const fonction = espaceDuChemin ? fonctionDuChemin(pathname) : null;
  if (fonction && ici.fonctions && !ici.fonctions.includes(fonction)) {
    return vers(`/${espaceDuChemin}`, { msg: "Cette fonction n’est pas incluse dans l’offre de la Chambre.", ton: "erreur" });
  }
  if (espaceDuChemin === "admin" && ici.paiementAttendu && !ouvertAvantPaiement(pathname)) {
    return vers("/admin/abonnement", { onglet: "factures", msg: MESSAGE_AVANT_PAIEMENT, ton: "erreur" });
  }

  const cookieVisite = request.cookies.get(NOM_COOKIE_VISITE)?.value;
  if (session.visite || cookieVisite) {
    const visite = lireVisite(cookieVisite);
    if (!session.visite || !visite || !ici.accesDev || visite.u !== session.userId) {
      const reponse = vers(CONNEXION);
      reponse.cookies.delete(NOM_COOKIE);
      reponse.cookies.delete(NOM_COOKIE_VISITE);
      return reponse;
    }
  }

  if (!espaceDuChemin) return NextResponse.next();
  if (user.role === "admin" && pathname === "/membre/rendez-vous") {
    return vers("/admin/rendez-vous", { msg: "Ce lien ouvre la prise de rendez-vous des membres : il fonctionne pour un membre connecté." });
  }
  if (user.role !== espaceDuChemin) return vers(ACCUEIL[user.role] ?? CONNEXION);
  if (espaceDuChemin === "admin") return NextResponse.next();

  const vue = await vueMembre(user.memberId, user.chambreId);
  if (vue?.statut === "candidature") return vers(CONNEXION, { attente: "1" });
  if (TOUJOURS_OUVERT.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (isAccessLocked(vue)) return vers(REPLI, { verrouille: "1" });
  return NextResponse.next();
}

export default async function proxy(request: NextRequest) {
  const hote = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (process.env.NODE_ENV === "production" && request.headers.get("x-forwarded-proto")?.split(",")[0].trim() === "http") {
    const domaine = (hote ?? "").split(",")[0].trim();
    const visiteur = /[a-z]/i.test(domaine.replace(/:\d+$/, "")) && domaine.includes(".") && !/^localhost(:\d+)?$/i.test(domaine);
    const page = !request.nextUrl.pathname.startsWith("/_next/") && !/\.[a-z0-9]+$/i.test(request.nextUrl.pathname);
    if (visiteur && page) return NextResponse.redirect(`https://${domaine}${request.nextUrl.pathname}${request.nextUrl.search}`, 308);
  }
  if (estHoteGM(hote)) return proxyGM(request);
  if (estHotePlateforme(hote)) return proxyPlateforme(request);
  if (estGM(request.nextUrl.pathname) || estSitePlateforme(request.nextUrl.pathname)) return introuvable();

  const ici = await resoudreHote(hote);
  if (ici.partage) return proxyPartage(request, ici.partage);
  if (!ici.id) return introuvable();
  if (!ici.propre) {
    const canonique = versDomainePrincipal(request);
    if (canonique) return canonique;
  }
  const chemin = request.nextUrl.pathname;
  if (ici.suspendue && !OUVERT_SI_SUSPENDUE(chemin)) return espaceBloque(ici.id, "suspendu", chemin);
  if (ici.restriction === "blocage" && !OUVERT_SI_SUSPENDUE(chemin)) return espaceBloque(ici.id, "retard", chemin);
  if (ici.restriction === "lecture" && request.method === "POST" && request.headers.has("next-action") && !OUVERT_SI_SUSPENDUE(chemin)) {
    return new NextResponse("Espace en lecture seule : une facture de l’abonnement attend son paiement.", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const { pathname } = request.nextUrl;
  const espace = pathname.startsWith("/admin")
    ? "admin"
    : pathname.startsWith("/membre")
      ? "membre"
      : null;
  if (!espace) return NextResponse.next();

  const fonction = fonctionDuChemin(pathname);
  if (fonction && ici.fonctions && !ici.fonctions.includes(fonction)) {
    const accueil = request.nextUrl.clone();
    accueil.pathname = `/${espace}`;
    accueil.search = new URLSearchParams({ msg: "Cette fonction n’est pas incluse dans l’offre de la Chambre.", ton: "erreur" }).toString();
    return NextResponse.redirect(accueil);
  }
  if (espace === "admin" && ici.paiementAttendu && !ouvertAvantPaiement(pathname)) {
    const abonnement = request.nextUrl.clone();
    abonnement.pathname = "/admin/abonnement";
    abonnement.search = new URLSearchParams({ onglet: "factures", msg: MESSAGE_AVANT_PAIEMENT, ton: "erreur" }).toString();
    return NextResponse.redirect(abonnement);
  }

  const vers = (chemin: string, params?: Record<string, string>) => {
    const url = request.nextUrl.clone();
    url.pathname = chemin;
    url.search = "";
    for (const [k, v] of Object.entries(params ?? {})) {
      url.searchParams.set(k, v);
    }
    return NextResponse.redirect(url);
  };

  const session = lireSession(request.cookies.get(NOM_COOKIE)?.value);
  if (!session) {
    return vers(CONNEXION, { suite: `${pathname}${request.nextUrl.search}` });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true, memberId: true, motDePasseModifieLe: true, sessionActive: true, chambreId: true },
  });
  if (!user || sessionPerimee(session, user.motDePasseModifieLe)) {
    return vers(CONNEXION);
  }
  if (sessionRemplacee(session, user)) {
    const reponse = vers(CONNEXION, { appareil: "1" });
    reponse.cookies.delete(NOM_COOKIE);
    return reponse;
  }
  if (user.chambreId !== ici.id) {
    const reponse = vers(CONNEXION, { suite: `${pathname}${request.nextUrl.search}` });
    reponse.cookies.delete(NOM_COOKIE);
    return reponse;
  }
  const cookieVisite = request.cookies.get(NOM_COOKIE_VISITE)?.value;
  if (session.visite || cookieVisite) {
    const visite = lireVisite(cookieVisite);
    if (!session.visite || !visite || !ici.accesDev || visite.u !== session.userId) {
      const reponse = vers(CONNEXION);
      reponse.cookies.delete(NOM_COOKIE);
      reponse.cookies.delete(NOM_COOKIE_VISITE);
      return reponse;
    }
  }
  if (user.role === "admin" && pathname === "/membre/rendez-vous") {
    return vers("/admin/rendez-vous", {
      msg: "Ce lien ouvre la prise de rendez-vous des membres : il fonctionne pour un membre connecté.",
    });
  }
  if (user.role !== espace) return vers(ACCUEIL[user.role] ?? CONNEXION);

  if (espace === "admin") return NextResponse.next();

  const vue = await vueMembre(user.memberId, user.chambreId);

  if (vue?.statut === "candidature")
    return vers(CONNEXION, { attente: "1" });

  if (TOUJOURS_OUVERT.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  if (isAccessLocked(vue)) {
    return vers(REPLI, { verrouille: "1" });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|televersements|favicon.ico|apple-icon.png).*)",
  ],
};
