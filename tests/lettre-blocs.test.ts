import { describe, expect, it } from "vitest";
import { docAnnonce, docVide, lireDoc, nettoyerHtml, sectionVide, urlSure, versHtml, versTexte, type DocLettre } from "@/lib/lettre-blocs";

const O = {
  base: "https://site.mg",
  vars: { prenom: "Noro", entreprise: "Bio Sud" },
  mention: "Vous êtes membre.",
  desabonnement: "https://site.mg/desabonnement?x",
  coordonnees: { adresse: "Antananarivo", email: "info@x.mg", telephone: "+261", confidentialite: "https://x.mg/conf" },
};

describe("lettre de la newsletter", () => {
  it("nettoie le texte mis en forme : garde gras, italique, liens sûrs, listes ; retire le reste", () => {
    const h = nettoyerHtml('<b>gras</b> <i onclick="x">ital</i> <script>alert(1)</script><a href="javascript:x">a</a> <a href="https://a.mg" target="_blank">b</a><img src=x onerror=y><ul><li>un</li></ul><span style="color:red">t</span>');
    expect(h).toBe('<strong>gras</strong> <em>ital</em> <a>a</a> <a href="https://a.mg">b</a><ul><li>un</li></ul><span>t</span>');
  });

  it("refuse les adresses dangereuses", () => {
    expect(urlSure("javascript:alert(1)")).toBe("");
    expect(urlSure("cancham.mg/agenda")).toBe("https://cancham.mg/agenda");
    expect(urlSure("/televersements/lettre-1.webp")).toBe("/televersements/lettre-1.webp");
    expect(urlSure("/photos/cancham-02.jpg")).toBe("/photos/cancham-02.jpg");
    expect(urlSure("/admin/x")).toBe("");
  });

  it("relit un contenu enregistré en corrigeant ce qui est invalide (couleurs hors palette, adresses, types)", () => {
    const d = lireDoc(JSON.stringify({ v: 3, fond: "fuchsia", sections: [
      { type: "bouton", url: "javascript:x", libelle: "Go", couleurBouton: "#ff00ff", taille: 99 },
      { type: "inconnu" },
      { type: "bandeau", image: "javascript:x", titre: "T", fond: "degrade" },
      { type: "reseaux", liens: { facebook: "fb.com/x", tiktok: "javascript:y" } },
    ] }))!;
    expect(d.fond).toBe("brume");
    expect(d.sections.map((s) => s.type)).toEqual(["bouton", "bandeau", "reseaux"]);
    expect(d.sections[0]).toMatchObject({ url: "", libelle: "Go", couleurBouton: "chambre", taille: 22 });
    expect(d.sections[1]).toMatchObject({ image: "", titre: "T", fond: "degrade" });
    expect(d.sections[2]).toMatchObject({ liens: { facebook: "https://fb.com/x", tiktok: "" }, couleurIcone: "rouge" });
    expect(lireDoc(JSON.stringify({ v: 3, sections: [{ type: "reseaux", couleurIcone: "vert" }, { type: "reseaux", couleurIcone: "#123456" }] }))!.sections)
      .toMatchObject([{ couleurIcone: "vert" }, { couleurIcone: "rouge" }]);
    expect(lireDoc("Bonjour,\n\ntexte simple")).toBeNull();
  });

  it("reprend une lettre des éditeurs précédents", () => {
    const v2 = lireDoc(JSON.stringify({ v: 2, bandeau: { titre: "Ancien" }, blocs: [{ type: "texte", html: "Bonjour" }], appel: { actif: true, titre: "Venez" }, pied: { reseaux: { linkedin: "https://l.in/x" } } }))!;
    expect(v2.sections.map((s) => s.type)).toEqual(["logo", "bandeau", "texte", "appel", "reseaux", "pied"]);
    expect(v2.sections[1]).toMatchObject({ titre: "Ancien" });
  });

  it("produit le courriel : couleurs de la palette, variables, images absolues, réseaux remplis, désabonnement", () => {
    const doc: DocLettre = { ...docVide({ linkedin: "https://linkedin.com/x" }), apercu: "Pour {prenom}" };
    doc.sections.push(
      { id: "a", type: "image", fond: "", align: "center", url: "/televersements/a.webp", lien: "", alt: "", largeur: 100 },
      { id: "b", type: "texte", fond: "menthe", align: "left", html: "Chez <b>{entreprise}</b>", taille: 16, couleur: "vert" },
    );
    const html = versHtml(doc, O);
    expect(html).toContain("Pour Noro");
    expect(html).toContain("https://site.mg/marque/logo-couleur.png");
    expect(html).toContain('src="https://site.mg/televersements/a.webp"');
    expect(html).toContain("Chez <strong>Bio Sud</strong>");
    expect(html).toContain("background-color:#e3f3ea");
    expect(html).toContain("color:#007140");
    expect(html).toContain("/marque/reseaux/linkedin-rouge.png");
    expect(html).not.toContain("/marque/reseaux/facebook-");
    expect(html).toContain("https://site.mg/desabonnement?x");
    expect(versTexte(doc, O)).toContain("Chez Bio Sud");
  });

  it("garde l'alignement des paragraphes et les couleurs de la palette, retire les autres", () => {
    const h = nettoyerHtml('<div style="text-align: center;">Milieu</div><p align="right">Fin</p><div style="text-align:start">x</div><span style="color: rgb(0, 113, 64);">vert</span><font color="#ff0000">rouge vif</font>');
    expect(h).toBe('<p style="text-align:center">Milieu</p><p style="text-align:right">Fin</p><p>x</p><span style="color:#007140">vert</span><span>rouge vif</span>');
    const html = versHtml({ ...docVide(), sections: [{ id: "t", type: "texte", fond: "", align: "left", html: '<p style="text-align:justify">J</p>', taille: 15, couleur: "ardoise" }] }, O);
    expect(html).toContain('<p style="margin:0 0 12px;text-align:justify">J</p>');
  });

  it("logo remplaçable (L’Alliée Virtuelle par défaut) et pied de page entièrement modifiable", () => {
    const d = docVide();
    expect(versHtml(d, O)).toContain("/marque/logo-couleur.png");
    const logo = { ...d.sections[0], image: "/televersements/mon-logo.png", largeur: 120 } as (typeof d.sections)[number];
    const pied = { ...d.sections.at(-1)!, adresse: "Montréal", email: "", telephone: "+1 514", copyright: "© Moi", confidentialite: "" } as (typeof d.sections)[number];
    const html = versHtml({ ...d, sections: [logo, pied] }, O);
    expect(html).toContain('src="https://site.mg/televersements/mon-logo.png" width="120"');
    expect(html).toContain("Montréal");
    expect(html).toContain("+1 514");
    expect(html).toContain("© Moi");
    expect(html).not.toContain("Politique de confidentialité");
    expect(html).not.toContain("mailto:");
  });

  it("couleur de la Chambre : boutons, liens et dégradé du bandeau la prennent ; sans couleur réglée, rien ne change", () => {
    const doc: DocLettre = { ...docVide(), sections: [sectionVide("bandeau"), sectionVide("bouton"), sectionVide("appel")] };
    const defaut = versHtml(doc, O);
    expect(defaut).toContain("background:#ad0707;");
    expect(defaut).toContain("linear-gradient(120deg,#ad0707 0%,#5c1220 52%,#007140 100%)");
    expect(versHtml(doc, { ...O, principale: null })).toBe(defaut);
    expect(versHtml(doc, { ...O, principale: "rouge" })).toBe(defaut);

    const theme = versHtml(doc, { ...O, principale: "#047857" });
    expect(theme).toContain("background:#047857;");
    expect(theme).toContain("background-color:#047857;background-image:linear-gradient(120deg,");
    expect(theme).not.toContain("#ad0707");
    expect(theme).not.toContain("#007140");
  });

  it("icônes des réseaux : pas de couleur de la Chambre (une image par couleur fixe)", () => {
    expect(lireDoc(JSON.stringify({ v: 3, sections: [{ type: "reseaux", couleurIcone: "chambre" }] }))!.sections).toMatchObject([{ couleurIcone: "rouge" }]);
  });

  it("annonce d’un événement : photo, détails et bouton d’inscription déjà en place", () => {
    const url = "https://client.site.mg/c/ucan/evenements/e1";
    const annonce = { titre: "Gala <de> fin d’année", quand: "vendredi 15 janvier 2027, 18:00", lieu: "Salle des fêtes", presentation: "Une soirée.", intervenants: ["Noro, Directrice"], tarif: "Billets dès 25 $", url };
    const d = docAnnonce({ ...annonce, photo: "/photos/gala.jpg" });
    expect(d.sections.map((s) => s.type)).toEqual(["logo", "bandeau", "image", "texte", "texte", "texte", "texte", "bouton", "texte", "reseaux", "pied"]);
    expect(d.sections).toContainEqual(expect.objectContaining({ type: "image", url: "/photos/gala.jpg", lien: url }));
    expect(d.sections).toContainEqual(expect.objectContaining({ type: "bouton", libelle: "Je m’inscris", url }));
    expect(lireDoc(JSON.stringify(d))!.sections).toContainEqual(expect.objectContaining({ type: "image", url: "/photos/gala.jpg" }));
    const html = versHtml(d, O);
    expect(html).toContain("https://site.mg/photos/gala.jpg");
    expect(html).toContain("Gala &lt;de&gt; fin d’année");
    expect(html).toContain("Bonjour Noro");
    expect(docAnnonce({ ...annonce, photo: null, intervenants: [], tarif: null }).sections.map((s) => s.type)).toEqual(["logo", "bandeau", "texte", "texte", "bouton", "texte", "reseaux", "pied"]);
  });
});
