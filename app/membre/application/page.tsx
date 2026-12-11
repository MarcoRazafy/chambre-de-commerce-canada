import type { Metadata } from "next";
import { InstallerApplication } from "@/components/InstallerApplication";
import { Saillant, ViewHead } from "@/components/ui";

export const metadata: Metadata = { title: "Installer l’application" };

export default function Application() {
  return (
    <>
      <ViewHead
        title={
          <>
            Installer l’<Saillant>application</Saillant>
          </>
        }
      />
      <InstallerApplication />
    </>
  );
}
