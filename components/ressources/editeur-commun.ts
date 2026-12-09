import { AlignCenter, AlignLeft, AlignRight, Heading, Image as IconeImage, Type, Video, type LucideIcon } from "lucide-react";
import type { Alignement, Bloc, Ligne, TypeBloc } from "@/lib/blocs";

interface Media {
  local?: File;
  apercu?: string;
}
export type EditeTitre = {
  cle: string;
  type: "titre";
  texte: string;
  niveau: 2 | 3;
  alignement?: Alignement;
  couleur?: string;
};
type EditeTexte = { cle: string; type: "texte"; lignes: Ligne[] };
export type EditePhoto = {
  cle: string;
  type: "photo";
  fichier: string;
  legende: string;
} & Media;
export type EditeVideo = {
  cle: string;
  type: "video";
  source: "fichier" | "lien";
  fichier: string;
  url: string;
} & Media;
export type Edite = EditeTitre | EditeTexte | EditePhoto | EditeVideo;

export const CATALOGUE: { type: TypeBloc; nom: string; Icone: LucideIcon }[] = [
  { type: "titre", nom: "Titre", Icone: Heading },
  { type: "texte", nom: "Texte", Icone: Type },
  { type: "photo", nom: "Photo", Icone: IconeImage },
  { type: "video", nom: "Vidéo", Icone: Video },
];
export const NOM = Object.fromEntries(CATALOGUE.map((c) => [c.type, c.nom])) as Record<
  TypeBloc,
  string
>;

export const MARQUE = "application/x-cancham-bloc";

export const versEdite = (b: Bloc, cle: string): Edite =>
  b.type === "titre" || b.type === "texte"
    ? { cle, ...b }
    : b.type === "photo"
      ? { cle, type: "photo", fichier: b.fichier, legende: b.legende ?? "" }
      : b.source === "lien"
        ? { cle, type: "video", source: "lien", fichier: "", url: b.url }
        : {
            cle,
            type: "video",
            source: "fichier",
            fichier: b.fichier,
            url: "",
          };

export const neuf = (type: TypeBloc, cle: string): Edite =>
  type === "titre"
    ? { cle, type, texte: "", niveau: 2 }
    : type === "texte"
      ? { cle, type, lignes: [] }
      : type === "photo"
        ? { cle, type, fichier: "", legende: "" }
        : { cle, type, source: "fichier", fichier: "", url: "" };

export const estVide = (b: Edite) =>
  b.type === "titre"
    ? !b.texte.trim()
    : b.type === "texte"
      ? !b.lignes.length
      : !b.local && !b.fichier && !(b.type === "video" && b.url.trim());

export const ALIGNEMENTS: {
  valeur: Alignement | undefined;
  nom: string;
  Icone: LucideIcon;
}[] = [
  { valeur: undefined, nom: "Aligner à gauche", Icone: AlignLeft },
  { valeur: "centre", nom: "Centrer", Icone: AlignCenter },
  { valeur: "droite", nom: "Aligner à droite", Icone: AlignRight },
];
export const CLASSE_ALIGNEMENT: Record<Alignement, string> = {
  centre: "text-center",
  droite: "text-right",
};
