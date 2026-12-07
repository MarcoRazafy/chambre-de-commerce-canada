import Image from "next/image";

/** taille : hauteur réglée par la Chambre (px) ; sinon la hauteur par défaut */
export function LogoEspace({ logo, nom, centre = false, taille }: { logo: string | null; nom: string; centre?: boolean; taille?: number }) {
  const hauteur = taille ? { height: taille } : undefined;
  if (!logo) {
    return (
      <Image
        src="/marque/logo-blanc.png"
        alt="L’Alliée Virtuelle"
        width={1000}
        height={871}
        priority
        sizes="120px"
        className={`block w-auto max-w-full object-contain ${centre ? "mx-auto" : ""} ${taille ? "" : centre ? "h-24" : "h-20"}`}
        style={hauteur}
      />
    );
  }
  return <Image src={logo} alt={nom} width={400} height={160} priority sizes="200px" className={`block w-auto object-contain ${centre ? "mx-auto max-w-full object-center" : "max-w-[200px] object-left"} ${taille ? "" : centre ? "h-28" : "h-14"}`} style={hauteur} />;
}
