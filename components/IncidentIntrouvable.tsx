import Link from "next/link";
import { House } from "lucide-react";
import { ACTION_ICONE, Incident } from "@/components/Incident";
import { Illustration } from "@/components/Illustration";
import { introuvable } from "@/lib/illustrations";

export function IncidentIntrouvable({
  accueil,
  pleinEcran = false,
}: {
  accueil: string;
  pleinEcran?: boolean;
}) {
  return (
    <Incident
      pleinEcran={pleinEcran}
      illustration={<Illustration svg={introuvable} className="mx-auto w-[min(320px,72vw)]" />}
      surtitre="Erreur 404"
      titre="Page introuvable"
      actions={
        <Link href={accueil} aria-label="Retour à l’accueil" title="Retour à l’accueil" className={ACTION_ICONE}>
          <House size={26} aria-hidden />
        </Link>
      }
    >
      <p className="m-0">
        Cette page n’existe pas, ou plus : le lien est peut-être ancien, ou ce
        qu’il montrait a été retiré.
      </p>
    </Incident>
  );
}
