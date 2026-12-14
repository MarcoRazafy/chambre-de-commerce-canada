import { describe, expect, it } from "vitest";
import { depuisEditeur, enTexte, estEnrichi, lireBlocs, nettoyerTexteEnrichi } from "@/lib/texte-enrichi";

describe("texte mis en forme", () => {
  it("garde un ancien texte simple tel quel : paragraphes, retours à la ligne, signes < et &", () => {
    const t = "Dîner & musique.\r\nTenue de soirée\r\n\r\nPlaces < 80, écrivez à <info@x.mg>";
    expect(estEnrichi(t)).toBe(false);
    expect(nettoyerTexteEnrichi(t)).toBe(t);
    expect(enTexte(t)).toBe(t);
    expect(lireBlocs(t)).toEqual([
      { type: "p", morceaux: [{ texte: "Dîner & musique.\nTenue de soirée" }] },
      { type: "p", morceaux: [{ texte: "Places < 80, écrivez à <info@x.mg>" }] },
    ]);
  });

  it("remet au propre ce que produit le navigateur : première ligne nue, <div>, liste dans un paragraphe, paragraphes vides", () => {
    expect(depuisEditeur("Bonjour<div>à <b>tous</b></div><p><br></p><p><ul><li>un</li><li><i>deux</i></li></ul></p>")).toBe(
      "<p>Bonjour</p><p>à <strong>tous</strong></p><ul><li>un</li><li><em>deux</em></li></ul>",
    );
    expect(depuisEditeur('<p style="text-align: center;"><u>Titre</u><br>suite</p><ol><li>a</li></ol>')).toBe('<p style="text-align:center"><u>Titre</u><br>suite</p><ol><li>a</li></ol>');
    expect(depuisEditeur("<p><br></p>")).toBe("");
    expect(depuisEditeur("<ul><li>a<ul><li>b</li></ul></li><li><p>c</p><p>d</p></li></ul><p>fin</p>")).toBe("<ul><li>a</li><li>b</li><li>c<br>d</li></ul><p>fin</p>");
  });

  it("garde les liens sûrs et les couleurs de la palette, retire le reste", () => {
    const h = depuisEditeur('<p onclick="x"><a href="https://a.mg/?x=1&amp;y=2">voir <b>ici</b></a> <a href="javascript:x">non</a> <font color="#007140">vert</font> <font color="#ff00ff">rose</font><script>alert(1)</script><img src=x onerror=y></p>');
    expect(h).toBe('<p><a href="https://a.mg/?x=1&amp;y=2">voir <strong>ici</strong></a> non <span style="color:#007140">vert</span> rose</p>');
    expect(nettoyerTexteEnrichi('<p>a</p><iframe src="x"></iframe><p><b>b')).toBe("<p>a</p><p><strong>b</strong></p>");
  });

  it("se relit à l'identique", () => {
    const h = depuisEditeur('<p>5 &lt; 10 &amp; l\'été "chaud"</p><p><b><i>x</i></b> y</p><ul><li><a href="mailto:a@b.mg">a</a></li></ul>');
    expect(depuisEditeur(h)).toBe(h);
    expect(nettoyerTexteEnrichi(h)).toBe(h);
  });

  it("espaces insécables : garde ceux de la typographie, pas ceux de l'éditeur", () => {
    expect(depuisEditeur("<p>Tarif&nbsp;: 25&nbsp;$ pour&nbsp;tous «&nbsp;oui&nbsp;»</p>")).toBe("<p>Tarif : 25 $ pour tous « oui »</p>");
  });

  it("donne le texte seul pour les cartes et les aperçus", () => {
    expect(enTexte("<p>Une <strong>soirée</strong> &amp; un dîner</p><ul><li>un</li><li>deux</li></ul><ol><li>a</li></ol>")).toBe("Une soirée & un dîner\n\n• un\n• deux\n\n1. a");
  });
});
