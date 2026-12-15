import type { CSSProperties } from "react";
import Image from "next/image";
import type { StylePage } from "@/lib/couleurs-evenement";

/**
 * Le cadre de la page porte « group/page », et data-fond quand la Chambre a une image ou une couleur de fond : les classes
 * ci-dessous n’agissent que là. « sombre » : image sous un filtre foncé ou léger, ou couleur foncée ; « clair » : le reste.
 * vars : variables du thème, posées sur le même élément.
 */
export function cadreFond(image: string | null | undefined, { fondPage: couleur, filtre }: Pick<StylePage, "fondPage" | "filtre">, vars: Record<string, string>) {
  const ton = image ? (filtre.sombre ? "sombre" : "clair") : couleur ? (couleur.sombre ? "sombre" : "clair") : undefined;
  return {
    className: `group/page ${image ? "isolate" : ""}`,
    "data-fond": ton,
    style: { ...vars, ...(couleur && !image ? { backgroundColor: couleur.couleur } : {}) } as CSSProperties,
  };
}

/** Titre ou texte posé directement sur le fond */
export const TITRE_SUR_FOND = "group-data-[fond=sombre]/page:text-white group-data-[fond=clair]/page:text-ink";
/** Lien de retour posé directement sur le fond */
export const LIEN_SUR_FOND = "group-data-[fond=sombre]/page:text-white/90 group-data-[fond=sombre]/page:hover:text-white group-data-[fond=clair]/page:text-ink";
/** Carte blanche qui porte le contenu, seulement quand il y a un fond */
export const FEUILLE_SUR_FOND =
  "group-data-fond/page:rounded-2xl group-data-fond/page:bg-white group-data-fond/page:p-5 sm:group-data-fond/page:p-9 group-data-[fond=sombre]/page:shadow-[0_24px_60px_-24px_rgb(0_0_0/0.6)] group-data-[fond=clair]/page:shadow-[0_24px_60px_-32px_rgb(15_29_44/0.35)]";

/** Image de fond des pages publiques : elle reste fixe pendant le défilement, sous son filtre ; floutée, elle déborde pour garder des bords nets */
export function FondPublic({ src, filtre }: { src?: string | null; filtre: StylePage["filtre"] }) {
  if (!src) return null;
  return (
    <div aria-hidden className="fixed inset-x-0 top-0 -z-10 h-lvh overflow-hidden bg-[#0f1d2c] print:hidden">
      <div className="absolute" style={{ inset: -2 * filtre.flou, filter: filtre.flou ? `blur(${filtre.flou}px)` : undefined }}>
        <Image src={src} alt="" fill priority sizes="100vw" className="object-cover" />
      </div>
      <div className="absolute inset-0" style={{ background: filtre.voile }} />
    </div>
  );
}
