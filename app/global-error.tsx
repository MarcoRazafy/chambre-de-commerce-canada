"use client";

import { useEffect } from "react";
import { incident } from "@/lib/illustrations";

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
            style={{ width: "min(260px, 64vw)", margin: "0 auto 18px", color: "#ad0707" }}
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
            style={{
              marginTop: 18,
              background: "#ad0707",
              color: "#fff",
              border: 0,
              borderRadius: 8,
              padding: "12px 22px",
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Réessayer
          </button>
        </main>
      </body>
    </html>
  );
}
