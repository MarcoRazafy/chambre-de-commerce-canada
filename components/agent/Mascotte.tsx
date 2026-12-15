import Image from "next/image";

const MASQUE = "url(/marque/assistant-casque-sigle.png) center / contain no-repeat";

/** Le logo de l’assistant sur sa tuile : accueil du panneau. */
export function Mascotte({ taille = 88 }: { taille?: number }) {
  return <Image src="/marque/assistant-casque.png" alt="" width={taille} height={taille} className="rounded-[24%]" style={{ width: taille, height: taille }} />;
}

/** Sa silhouette seule, de la couleur du texte qui l’entoure : bouton, en-tête et réponses. */
export function SigleAssistant({ size = 24 }: { size?: number }) {
  return <span aria-hidden className="block shrink-0 bg-current" style={{ width: size, height: size, mask: MASQUE, WebkitMask: MASQUE }} />;
}
