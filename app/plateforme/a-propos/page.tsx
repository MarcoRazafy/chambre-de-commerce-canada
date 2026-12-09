import type { Metadata } from "next";
import { PageTexte } from "@/components/plateforme/site/blocs";

export const metadata: Metadata = {
  title: { absolute: "À propos · L’Alliée Virtuelle" },
  description: "L’Alliée Virtuelle, la plateforme des Chambres de commerce, conçue, dessinée et développée par TwinsDev.",
};

const PORTFOLIO = "https://twinsdev.ucan-mih.com";

export default function APropos() {
  return (
    <PageTexte titre="À propos">
      <h2>La plateforme</h2>
      <p>
        L’Alliée Virtuelle est un espace de gestion pour les Chambres de commerce et les associations d’affaires : adhésions, cotisations, événements, communication, avec un espace pour leurs membres. Chaque Chambre dispose de son propre espace, à sa propre adresse.
      </p>

      <h2>Conception et développement</h2>
      <p>La conception, le design et le développement de la plateforme ont été réalisés par TwinsDev :</p>
      <ul>
        <li>RAZAFIMAMONJY Faneva Loic</li>
        <li>RAZAFIMAMONJY Fahendrena Marco</li>
      </ul>
      <p>
        Portfolio :{" "}
        <a href={PORTFOLIO} target="_blank" rel="noopener noreferrer">
          twinsdev.ucan-mih.com
        </a>
      </p>
    </PageTexte>
  );
}
