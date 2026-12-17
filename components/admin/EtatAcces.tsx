import { CheckCircle2, MailCheck, UserX } from "lucide-react";
import { AccederButton } from "@/components/forms/membre/Acces";
import { Pill } from "@/components/ui";
import type { AccesMembre } from "@/lib/acces-membres";
import { fmtDate } from "@/lib/format";

export function EtatAcces({
  acces,
  memberId,
  nom,
  candidature,
  retour,
  large = false,
}: {
  acces: AccesMembre;
  memberId: string;
  nom: string;
  candidature: boolean;
  retour: string;
  large?: boolean;
}) {
  const bouton = (renvoi: boolean) => (
    <AccederButton
      memberId={memberId}
      nom={nom}
      candidature={candidature}
      renvoi={renvoi}
      retour={retour}
      large={large}
    />
  );

  if (candidature && acces.contact) return bouton(false);

  switch (acces.etat) {
    case "actif":
      return (
        <Pill tone="ok" nu icon={<CheckCircle2 size={11} />}>
          Accès actif
        </Pill>
      );
    case "invite":
      return (
        <span
          className={`flex gap-2 ${large ? "flex-col" : "items-center flex-wrap"}`}
        >
          <Pill tone="warn" nu icon={<MailCheck size={11} />}>
            Lien envoyé le{" "}
            {fmtDate(acces.inviteLe!, { day: "numeric", month: "short" })}
          </Pill>
          {bouton(true)}
        </span>
      );
    case "a_envoyer":
      return bouton(false);
    case "sans_contact":
      return <Pill nu icon={<UserX size={11} />}>Sans contact</Pill>;
  }
}
