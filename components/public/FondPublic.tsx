import type { CSSProperties } from "react";
import Image from "next/image";
import { VOILE_FOND, type StylePage } from "@/lib/couleurs-evenement";

/**
 * Le cadre de la page porte « group/page », et data-fond quand la Chambre a une image ou une couleur de fond : les classes
 * ci-dessous n’agissent que là. « sombre » : image (toujours assombrie) ou couleur foncée ; « clair » : couleur claire.
 * vars : variables du thème, posées sur le même élément.
 */
export function cadreFond(image: string | null | undefined, couleur: StylePage["fondPage"], vars: Record<string, string>) {
  const ton = image || couleur?.sombre ? "sombre" : couleur ? "clair" : undefined;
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

/** Image de fond des pages publiques : elle reste fixe pendant le défilement, assombrie pour que le contenu se lise */
export function FondPublic({ src }: { src?: string | null }) {
  if (!src) return null;
  return (
    <div aria-hidden className="fixed inset-x-0 top-0 -z-10 h-lvh overflow-hidden bg-[#0f1d2c] print:hidden">
      <Image src={src} alt="" fill priority sizes="100vw" className="object-cover" />
      <div className="absolute inset-0" style={{ background: VOILE_FOND }} />
    </div>
  );
}
