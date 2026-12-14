import Image from "next/image";
import { VOILE_FOND } from "@/lib/couleurs-evenement";

/** Le cadre de la page porte « group/page » et data-fond quand la Chambre a une image de fond : ces classes n’agissent que là */
export const cadreFond = (fond: string | null | undefined) => ({ className: `group/page ${fond ? "isolate" : ""}`, "data-fond": fond ? "" : undefined });

/** Titre ou texte posé directement sur l’image */
export const TITRE_SUR_FOND = "group-data-fond/page:text-white";
/** Lien de retour posé directement sur l’image */
export const LIEN_SUR_FOND = "group-data-fond/page:text-white/90 group-data-fond/page:hover:text-white";
/** Carte blanche qui porte le contenu, seulement quand il y a une image */
export const FEUILLE_SUR_FOND = "group-data-fond/page:rounded-2xl group-data-fond/page:bg-white group-data-fond/page:p-5 group-data-fond/page:shadow-[0_24px_60px_-24px_rgb(0_0_0/0.6)] sm:group-data-fond/page:p-9";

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
