import { docVide, echapper, sectionVide, type DocLettre, type PiedRegle, type Reseau, type Section } from "@/lib/lettre-blocs";

/* Courriel des billets personnalisé par la Chambre : sa lettre de départ, ses variables et le bloc des QR codes, toujours ajouté */

export const SUJET_BILLET = "Votre billet — {événement}";

export const MENTION_BILLET = "Vous recevez ce message car vous êtes inscrit(e) à cet événement. Pour toute question, répondez à ce message.";

export const VARIABLES_BILLET = [
  { cle: "prénom", libelle: "Prénom" },
  { cle: "nom", libelle: "Nom complet" },
  { cle: "événement", libelle: "Événement" },
  { cle: "date", libelle: "Date" },
  { cle: "lieu", libelle: "Lieu" },
];

export function billetParDefaut(reseaux: Partial<Record<Reseau, string>> = {}, pied: PiedRegle = {}): DocLettre {
  const d = docVide(reseaux, pied);
  const [logo, reseau, bas] = (["logo", "reseaux", "pied"] as const).map((t) => d.sections.find((s) => s.type === t)!);
  const bandeau = { ...(sectionVide("bandeau") as Extract<Section, { type: "bandeau" }>), titre: "Votre inscription est confirmée", sousTitre: "{événement}", taille: 28 };
  const message = {
    ...(sectionVide("texte") as Extract<Section, { type: "texte" }>),
    html: "Bonjour {prénom},<br><br>Votre inscription à « {événement} » est confirmée.<br>Quand : {date}<br>Où : {lieu}<br><br>Présentez votre QR code à l’accueil, sur un téléphone ou imprimé. Gardez cet e-mail.",
  };
  return { ...d, sections: [logo, bandeau, message, reseau, bas] };
}

/** Lignes du tableau de la lettre : un QR code par participant (pièce jointe « qr-CODE »), puis le bouton vers les billets */
export function blocBillets(participants: { nom: string; code: string }[], lien: string | undefined, couleur: string): string {
  const plusieurs = participants.length > 1;
  const codes = participants
    .map((p) => `<div style="margin:14px 0 0"><div style="font-weight:bold;color:#16202b;margin:0 0 6px">${echapper(`${p.nom ? `${p.nom} · ` : ""}${p.code}`)}</div><img src="cid:qr-${echapper(p.code)}" width="170" height="170" alt="QR code ${echapper(p.code)}" style="display:block;border:1px solid #e5eaf0;border-radius:10px;width:170px;height:170px"></div>`)
    .join("");
  const bouton = lien
    ? `<div style="margin:22px 0 0"><a href="${echapper(lien)}" style="display:inline-block;background:${couleur};color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:8px">${plusieurs ? "Voir les billets" : "Voir mon billet"}</a></div>`
    : "";
  return `<tr><td style="padding:8px 32px 20px;font-size:15px;line-height:1.6;color:#5b6b7a">${plusieurs ? "Les QR codes d’entrée, un par participant :" : "Votre QR code d’entrée :"}${codes}${bouton}</td></tr>`;
}
