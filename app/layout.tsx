import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { CouleurFenetre, EnregistrementApplication } from "@/components/Application";
import { IndicateurEnvois } from "@/components/EnvoisSuivis";
import { RetoursFormulaire } from "@/components/Mouvement";
import { Toast } from "@/components/Toast";
import {
  Fraunces,
  Hammersmith_One,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  Inter,
} from "next/font/google";
import { adresseSitePlateforme } from "@/lib/adresse-chambre";
import { CONCEPTEURS } from "@/lib/concepteurs";
import { metadonneesParDefaut } from "@/lib/metadonnees";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const hammersmith = Hammersmith_One({
  variable: "--font-hammersmith",
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  return {
    ...(await metadonneesParDefaut()),
    authors: [{ name: CONCEPTEURS.nom, url: CONCEPTEURS.url }, ...CONCEPTEURS.membres.map((name) => ({ name }))],
    creator: CONCEPTEURS.nom,
  };
}

function DonneesStructurees() {
  const site = adresseSitePlateforme();
  const donnees = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "L’Alliée Virtuelle",
    ...(site ? { url: site } : {}),
    description: "La plateforme des Chambres de commerce : adhésions, cotisations, événements, annuaire des membres et échanges.",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "fr",
    creator: {
      "@type": "Organization",
      name: CONCEPTEURS.nom,
      url: CONCEPTEURS.url,
      founder: CONCEPTEURS.membres.map((name) => ({ "@type": "Person", name })),
    },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(donnees).replace(/</g, "\\u003c") }} />;
}

/** Chrome peut proposer l’installation avant que React soit prêt : l’invitation est gardée dès le chargement */
const CAPTER_INSTALLATION =
  'addEventListener("beforeinstallprompt",function(e){window.__invitationInstallation=e});' +
  'addEventListener("appinstalled",function(){window.__invitationInstallation=null;window.__applicationInstallee=true});';

export const viewport: Viewport = {
  themeColor: "#0f1d2c",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="fr"
      className={`${fraunces.variable} ${plexSans.variable} ${plexMono.variable} ${hammersmith.variable} ${inter.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: CAPTER_INSTALLATION }} />
      </head>
      <body>
        {children}
        <Suspense>
          <Toast />
          <RetoursFormulaire />
        </Suspense>
        <EnregistrementApplication />
        <CouleurFenetre />
        <div className="poignee-fenetre" aria-hidden />
        <IndicateurEnvois />
        <DonneesStructurees />
      </body>
    </html>
  );
}
