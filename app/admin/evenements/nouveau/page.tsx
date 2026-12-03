import { EnTeteAdmin } from "@/components/admin/ui";
import { CreationEvenement } from "@/components/evenements/CreationEvenement";
import { iaBranchee } from "@/lib/actions/ia-evenement";
import { Saillant } from "@/components/ui";
import { getTousLesTags } from "@/lib/contacts-admin";
import { couleursChambre } from "@/lib/evenements-publics";

export default async function NouvelEvenement() {
  return (
    <>
      <EnTeteAdmin
        surtitre="Programme"
        titre={
          <>
            Nouvel <Saillant>événement</Saillant>
          </>
        }
      />
      <CreationEvenement iaActive={await iaBranchee()} tousTags={await getTousLesTags()} couleursChambre={await couleursChambre()} />
    </>
  );
}
