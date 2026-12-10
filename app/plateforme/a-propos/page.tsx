import type { Metadata } from "next";
import { PageTexte } from "@/components/plateforme/site/blocs";
import { CONCEPTEURS } from "@/lib/concepteurs";

export const metadata: Metadata = {
  title: { absolute: "À propos · L’Alliée Virtuelle" },
  description: "L’Alliée Virtuelle, la plateforme des Chambres de commerce, conçue, dessinée et développée par TwinsDev.",
};

export default function APropos() {
  return (
    <PageTexte titre="À propos">
      <h2>La plateforme</h2>
      <p>
        L’Alliée Virtuelle est un espace de gestion pour les Chambres de commerce et les associations d’affaires : adhésions, cotisations, événements, communication, avec un espace pour leurs membres. Chaque Chambre dispose de son propre espace, à sa propre adresse.
      </p>

      <h2>Conception et développement</h2>
      <p>La conception, le design et le développement de la plateforme ont été réalisés par {CONCEPTEURS.nom} :</p>
      <ul>
        {CONCEPTEURS.membres.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <p>
        Portfolio :{" "}
        <a href={CONCEPTEURS.url} target="_blank" rel="noopener">
          {CONCEPTEURS.url.replace(/^https:\/\//, "")}
        </a>
      </p>
    </PageTexte>
  );
}
