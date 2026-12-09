import Link from "next/link";
import { LogoOfficiel } from "@/components/public/Marque";

export function MarqueGM({ clair = false, degrade = false }: { clair?: boolean; degrade?: boolean }) {
  return (
    <Link href="/gm" aria-label="Espace administrateur, accueil" className={`inline-block rounded-md ${clair || degrade ? "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white" : ""}`}>
      <LogoOfficiel version={degrade ? "degrade" : clair ? "blanc" : "couleur"} className="text-[19px]" priority />
    </Link>
  );
}

export const PIED_GM = <>© {new Date().getFullYear()} L’Alliée Virtuelle</>;
