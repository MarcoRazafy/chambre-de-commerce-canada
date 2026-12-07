import Image from "next/image";
import type { ProfilChambre } from "@/lib/profil-chambre-defauts";

/** taille : hauteur réglée par la Chambre (px) ; sans elle, la taille par défaut de chaque emplacement */
export function LogoChambreAuth({ profil, taille }: { profil: Pick<ProfilChambre, "nom" | "logo">; taille?: number }) {
  return (
    <Image
      src={profil.logo}
      alt={profil.nom}
      width={400}
      height={160}
      priority
      sizes="480px"
      className={taille ? "w-auto object-contain object-left" : "h-14 w-auto max-w-[220px] object-contain object-left"}
      style={taille ? { height: taille, maxWidth: taille * 4 } : undefined}
    />
  );
}

export function CoordonneesChambre({ profil }: { profil: Pick<ProfilChambre, "nom" | "adresse" | "telephone" | "email"> }) {
  return (
    <span className="flex flex-col gap-0.5">
      <b className="text-[13px] font-semibold text-muted">{profil.nom}</b>
      {[profil.adresse, profil.telephone, profil.email].filter(Boolean).map((x) => (
        <span key={x} className="break-words">{x}</span>
      ))}
    </span>
  );
}
