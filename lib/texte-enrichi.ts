import { echapper, nettoyerHtml } from "@/lib/lettre-blocs";

/*
 * Texte mis en forme d'un champ (présentation d'un événement) : gras, italique, souligné, couleur, alignement, listes et liens.
 * Enregistré en HTML réduit qui commence toujours par un bloc (<p>, <ul>, <ol>) ; tout autre contenu est un texte simple,
 * paragraphes séparés par une ligne vide. À l'affichage, on passe par des blocs : jamais de HTML brut dans la page.
 */
/** Au-delà, l’enregistrement est refusé (rien n’est coupé en silence) */
export const LONGUEUR_MAX = 20_000;

/** Un bout de texte et son style ; « \n » : retour à la ligne */
export type Morceau = { texte: string; gras?: true; italique?: true; souligne?: true; couleur?: string; lien?: string };
export type Bloc = { type: "p"; align?: string; morceaux: Morceau[] } | { type: "ul" | "ol"; items: Morceau[][] };

export const estEnrichi = (t: string) => /^\s*<(p|ul|ol)[\s>]/i.test(t);

const ENTITES: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " ", "&amp;": "&" };
/** L'éditeur du navigateur pose des espaces insécables un peu partout : on ne garde que ceux de la typographie (« 25 $ », « Bonjour : ») */
const decoder = (t: string) =>
  t
    .replace(/&(?:lt|gt|quot|#39|nbsp|amp);/g, (e) => ENTITES[e])
    .replace(/ /g, (e, i: number, s: string) => (/[:;!?»%$€\d]/.test(s[i + 1] ?? "") || s[i - 1] === "«" ? e : " "));

const STYLES: Record<string, Partial<Morceau>> = { strong: { gras: true }, em: { italique: true }, u: { souligne: true } };
const memeStyle = (a: Morceau, b: Morceau) => a.gras === b.gras && a.italique === b.italique && a.souligne === b.souligne && a.couleur === b.couleur && a.lien === b.lien;

/** Sans blancs au début ni à la fin ; les bouts voisins de même style sont réunis */
function ranger(morceaux: Morceau[]): Morceau[] {
  const m = morceaux.map((x) => ({ ...x }));
  while (m.length && !(m[0].texte = m[0].texte.trimStart())) m.shift();
  while (m.length && !(m[m.length - 1].texte = m[m.length - 1].texte.trimEnd())) m.pop();
  return m.reduce<Morceau[]>((suite, x) => {
    const avant = suite.at(-1);
    if (avant && memeStyle(avant, x)) avant.texte += x.texte;
    else if (x.texte) suite.push(x);
    return suite;
  }, []);
}

function blocsDeHtml(brut: string): Bloc[] {
  const blocs: Bloc[] = [];
  const ouverts: { nom: string; style: Partial<Morceau> }[] = [];
  let courant: Morceau[] = [];
  let align: string | undefined;
  let liste: { type: "ul" | "ol"; items: Morceau[][] } | null = null;
  let profondeur = 0;

  const ajouter = (texte: string) => courant.push(Object.assign({ texte }, ...ouverts.map((o) => o.style)));
  const poser = () => {
    const morceaux = ranger(courant);
    courant = [];
    if (!morceaux.length) return;
    if (liste) liste.items.push(morceaux);
    else blocs.push({ type: "p", ...(align ? { align } : {}), morceaux });
  };
  const fermerListe = () => {
    poser();
    if (liste?.items.length) blocs.push(liste);
    liste = null;
    profondeur = 0;
  };

  for (const [, fin, nom, attributs, texte] of nettoyerHtml(brut, 10 * LONGUEUR_MAX).matchAll(/<(\/?)([a-z]+)([^>]*)>|([^<]+)/g)) {
    if (texte !== undefined) ajouter(decoder(texte.replace(/[ \t\r\n]+/g, " ")));
    else if (nom === "br") ajouter("\n");
    else if (nom === "ul" || nom === "ol") {
      if (!fin) {
        poser();
        liste ??= { type: nom, items: [] };
        profondeur++;
      } else if (liste && --profondeur <= 0) fermerListe();
      else poser();
    } else if (nom === "li") poser();
    else if (nom === "p") {
      // Dans une liste, les paragraphes d'un même élément restent ensemble
      if (liste) {
        if (!fin && ranger(courant).length) ajouter("\n");
        continue;
      }
      poser();
      align = fin ? undefined : /text-align:(center|right|justify)/.exec(attributs)?.[1];
    } else if (fin) {
      const i = ouverts.findLastIndex((o) => o.nom === nom);
      if (i >= 0) ouverts.splice(i, 1);
    } else if (nom === "a") {
      const lien = decoder(/href="([^"]*)"/.exec(attributs)?.[1] ?? "");
      ouverts.push({ nom, style: /^(https?:\/\/|mailto:|tel:|\/)/i.test(lien) ? { lien } : {} });
    } else if (nom === "span") {
      const couleur = /color:(#[0-9a-f]{6})/.exec(attributs)?.[1];
      ouverts.push({ nom, style: couleur ? { couleur } : {} });
    } else ouverts.push({ nom, style: STYLES[nom] ?? {} });
  }
  fermerListe();
  return blocs;
}

const blocsDeTexte = (t: string): Bloc[] =>
  t
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((texte) => ({ type: "p", morceaux: [{ texte }] }));

/** Le contenu enregistré, mis en forme ou texte simple */
export const lireBlocs = (t: string): Bloc[] => (estEnrichi(t) ? blocsDeHtml(t) : blocsDeTexte(t));

/** Bouts voisins qui portent le même lien */
export function parLien(morceaux: Morceau[]): { lien?: string; morceaux: Morceau[] }[] {
  return morceaux.reduce<{ lien?: string; morceaux: Morceau[] }[]>((groupes, m) => {
    const avant = groupes.at(-1);
    if (avant && avant.lien === m.lien) avant.morceaux.push(m);
    else groupes.push({ lien: m.lien, morceaux: [m] });
    return groupes;
  }, []);
}

function htmlMorceau(m: Morceau): string {
  let h = m.texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
  if (m.couleur) h = `<span style="color:${m.couleur}">${h}</span>`;
  if (m.souligne) h = `<u>${h}</u>`;
  if (m.italique) h = `<em>${h}</em>`;
  if (m.gras) h = `<strong>${h}</strong>`;
  return h;
}
const htmlMorceaux = (morceaux: Morceau[]) =>
  parLien(morceaux)
    .map((g) => {
      const h = g.morceaux.map(htmlMorceau).join("");
      return g.lien ? `<a href="${echapper(g.lien)}">${h}</a>` : h;
    })
    .join("");

export const enHtmlEnrichi = (blocs: Bloc[]): string =>
  blocs
    .map((b) =>
      b.type === "p"
        ? `<p${b.align ? ` style="text-align:${b.align}"` : ""}>${htmlMorceaux(b.morceaux)}</p>`
        : `<${b.type}>${b.items.map((i) => `<li>${htmlMorceaux(i)}</li>`).join("")}</${b.type}>`,
    )
    .join("");

/** Contenu de l'éditeur (HTML du navigateur) → HTML à enregistrer ; vide s'il n'y a pas de texte */
export const depuisEditeur = (html: string): string => enHtmlEnrichi(blocsDeHtml(html));

/** Saisie reçue par le serveur : HTML remis au propre, ou texte simple inchangé */
export const nettoyerTexteEnrichi = (saisie: string): string => (estEnrichi(saisie) ? depuisEditeur(saisie) : saisie);

/** Sans mise en forme : cartes, aperçus de partage, référencement */
export function enTexte(t: string): string {
  if (!estEnrichi(t)) return t;
  const brut = (morceaux: Morceau[]) => morceaux.map((m) => m.texte).join("");
  return lireBlocs(t)
    .map((b) => (b.type === "p" ? brut(b.morceaux) : b.items.map((x, i) => `${b.type === "ul" ? "•" : `${i + 1}.`} ${brut(x)}`).join("\n")))
    .join("\n\n");
}
