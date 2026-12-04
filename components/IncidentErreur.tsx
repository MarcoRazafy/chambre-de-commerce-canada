"use client";

import { useEffect } from "react";
import Link from "next/link";
import { House, RotateCw } from "lucide-react";
import { ACTION_ICONE, Incident } from "@/components/Incident";
import { Illustration } from "@/components/Illustration";
import { incident } from "@/lib/illustrations";

export function IncidentErreur({
  error,
  retry,
  accueil,
  pleinEcran = false,
}: {
  error: Error & { digest?: string };
  retry: () => void;
  accueil: string;
  pleinEcran?: boolean;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Incident
      pleinEcran={pleinEcran}
      illustration={<Illustration svg={incident} className="mx-auto w-[min(300px,70vw)]" />}
      surtitre="Incident"
      titre="Cette page n’a pas pu s’afficher"
      actions={
        <>
          <button type="button" onClick={() => retry()} aria-label="Réessayer" title="Réessayer" className={ACTION_ICONE}>
            <RotateCw size={26} aria-hidden />
          </button>
          <Link href={accueil} aria-label="Retour à l’accueil" title="Retour à l’accueil" className={ACTION_ICONE}>
            <House size={26} aria-hidden />
          </Link>
        </>
      }
    >
      <p className="m-0">
        Un problème est survenu de notre côté. Réessayez dans un instant ; s’il
        persiste, écrivez à l’équipe de la Chambre.
      </p>
      {error.digest ? (
        <p className="m-0 mt-3 text-[12px] text-faint">
          Référence à communiquer :{" "}
          <code className="font-mono text-muted select-all">
            {error.digest}
          </code>
        </p>
      ) : null}
    </Incident>
  );
}
