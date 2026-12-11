import type { Metadata } from "next";
import { InstallerApplication } from "@/components/InstallerApplication";
import { PageSite } from "@/components/plateforme/site/blocs";

export const metadata: Metadata = {
  title: { absolute: "Installer l’application · L’Alliée Virtuelle" },
  description: "Installez L’Alliée Virtuelle sur votre ordinateur (Windows, Mac, Linux, Chromebook) ou votre téléphone (Android, iPhone, iPad).",
};

export default function Application() {
  return (
    <PageSite>
      <div className="max-w-[960px] mx-auto px-5 sm:px-8 pt-12 sm:pt-16 pb-20 lg:pb-28">
        <h1 className="entree m-0 mb-10 text-[clamp(32px,4.2vw,48px)] leading-[1.08] text-ink">Installer l’application</h1>
        <InstallerApplication depuisSite />
      </div>
    </PageSite>
  );
}
