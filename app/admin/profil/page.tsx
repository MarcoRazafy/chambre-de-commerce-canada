import { EnTeteAdmin } from "@/components/admin/ui";
import { SupprimerMonCompteButton } from "@/components/forms/CompteForms";
import {
  FormulaireMotDePasse,
  FormulaireProfilEquipe,
} from "@/components/forms/ProfilEquipe";
import { Card, Saillant } from "@/components/ui";
import { MOT_DE_PASSE_MIN } from "@/lib/auth";
import { getCurrentUser } from "@/lib/session";

export default async function MonProfil() {
  const user = await getCurrentUser("admin");

  return (
    <>
      <EnTeteAdmin
        surtitre="Équipe de la Chambre"
        titre={
          <>
            Mon <Saillant>profil</Saillant>
          </>
        }
      />

      <div className="flex flex-col gap-[18px]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-[18px] xl:grid-cols-2">
          <FormulaireProfilEquipe user={user} />
          <FormulaireMotDePasse email={user.email} minimum={MOT_DE_PASSE_MIN} />
        </div>

        <Card className="flex flex-col gap-4 border-dashed p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
          <div className="min-w-0">
            <div className="surtitre text-faint mb-2">Zone sensible</div>
            <p className="m-0 max-w-[84ch] text-[12.5px] text-muted">
              La suppression retire votre compte et votre accès au back-office.
              Vos actions restent au journal, à votre nom. Le dernier
              administrateur ne peut pas partir sans successeur.
            </p>
          </div>
          <div className="shrink-0">
            <SupprimerMonCompteButton nom={user.nom} email={user.email} />
          </div>
        </Card>
      </div>
    </>
  );
}
