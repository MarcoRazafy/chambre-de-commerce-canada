import type { Metadata } from "next";
import { MarquerLu, RelectureAuto } from "@/components/gm/SupportGM";
import { SupportITMembre } from "@/components/support/SupportITMembre";
import { ViewHead } from "@/components/ui";
import { ecrireSupportIT, marquerLuSupportITMembre } from "@/lib/actions/support-it-membre";
import { getCurrentUser } from "@/lib/session";
import { supportITMembre } from "@/lib/support-it";

export const metadata: Metadata = { title: "Support IT" };

export default async function SupportIT() {
  const user = await getCurrentUser("membre");
  const { conversation } = await supportITMembre(user.id);
  const messages = conversation?.messages ?? [];

  return (
    <>
      <ViewHead title="Support IT" />
      <RelectureAuto />
      <SupportITMembre messages={messages} envoyer={ecrireSupportIT} />
      {conversation?.nonLus ? <MarquerLu repere={messages.at(-1)?.id ?? ""} marquer={marquerLuSupportITMembre} /> : null}
    </>
  );
}
