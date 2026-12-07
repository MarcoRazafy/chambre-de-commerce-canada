"use client";

import { useEffect, useSyncExternalStore } from "react";
import { couleurRetenue } from "@/components/CouleurHorsLigne";
import { incident } from "@/lib/illustrations";

const ROUGE = "#ad0707";
const sansAbonnement = () => () => {};

export default function ErreurGlobale({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  // La couleur de la Chambre retenue par le navigateur lors de la dernière visite (la base n’est pas joignable ici)
  const accent = useSyncExternalStore(sansAbonnement, () => couleurRetenue() ?? ROUGE, () => ROUGE);

  return (
    <html lang="fr">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px 16px",
          background: "#f3f5f8",
          color: "#0f1d2c",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
        }}
      >
        <title>Incident — L’Alliée Virtuelle</title>
        <main style={{ maxWidth: 480, textAlign: "center" }}>
          <div
            aria-hidden
            style={{ width: "min(260px, 64vw)", margin: "0 auto 18px", color: accent }}
            dangerouslySetInnerHTML={{ __html: incident }}
          />
          <div
            style={{
              fontSize: 11,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#8a97a6",
              fontWeight: 600,
              marginBottom: 8,
            }}
          >
            L’Alliée Virtuelle
          </div>
          <h1 style={{ fontSize: 26, margin: "0 0 12px" }}>
            La plateforme est momentanément indisponible
          </h1>
          <p style={{ fontSize: 14.5, lineHeight: 1.6, color: "#4a5a6b" }}>
            Un problème est survenu de notre côté. Réessayez dans un instant ;
            s’il persiste, écrivez à l’équipe de la Chambre.
          </p>
          {error.digest ? (
            <p style={{ fontSize: 12, color: "#8a97a6" }}>
              Référence à communiquer : <code>{error.digest}</code>
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => retry()}
            aria-label="Réessayer"
            title="Réessayer"
            style={{
              marginTop: 10,
              width: 48,
              height: 48,
              display: "inline-grid",
              placeItems: "center",
              background: "transparent",
              color: accent,
              border: 0,
              borderRadius: "50%",
              cursor: "pointer",
            }}
          >
            <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
          </button>
        </main>
      </body>
    </html>
  );
}
