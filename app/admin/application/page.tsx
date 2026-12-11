import type { Metadata } from "next";
import { EnTeteAdmin } from "@/components/admin/ui";
import { InstallerApplication } from "@/components/InstallerApplication";
import { Saillant } from "@/components/ui";

export const metadata: Metadata = { title: "Installer l’application" };

export default function Application() {
  return (
    <>
      <EnTeteAdmin
        surtitre="Équipe de la Chambre"
        titre={
          <>
            Installer l’<Saillant>application</Saillant>
          </>
        }
      />
      <InstallerApplication />
    </>
  );
}
