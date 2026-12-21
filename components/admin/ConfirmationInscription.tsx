import Link from "next/link";
import { Check, RotateCcw, Send } from "lucide-react";
import { Panneau } from "@/components/admin/ui";
import { EditeurBlocs } from "@/components/newsletter/EditeurBlocs";
import { enregistrerCourrielBillet, retablirCourrielBillet } from "@/lib/actions/courriel-billet";
import { billetParDefaut, blocBillets, MENTION_BILLET, SUJET_BILLET, VARIABLES_BILLET } from "@/lib/billet-modele";
import { prisma } from "@/lib/db";
import { hex, lireDoc } from "@/lib/lettre-blocs";
import { getParametres } from "@/lib/parametres";
import { couleurPrincipaleChambre, getProfilChambre, getProfilChambreBrut } from "@/lib/profil-chambre";
import { pngQr } from "@/lib/qr";

const CHAMP = "w-full rounded-[var(--radius-s)] border border-line bg-surface text-ink px-3 py-2.5 text-[13.6px] outline-none focus:border-accent";

/** La lettre de confirmation d’inscription d’un événement : son éditeur, avec un QR code d’exemple dans l’aperçu */
export async function ConfirmationInscription({ eventId, retour }: { eventId: string; retour: string }) {
  const [e, { reseaux, mentions }, profil, ancien, principale] = await Promise.all([
    prisma.event.findUnique({ where: { id: eventId }, select: { confirmationSujet: true, confirmationContenu: true } }),
    getParametres(),
    getProfilChambre(),
    getProfilChambreBrut(),
    couleurPrincipaleChambre(),
  ]);
  if (!e) return null;
  const propre = !!e.confirmationContenu;
  // Sans lettre propre, l’éditeur part de l’ancienne lettre commune si la Chambre en avait écrit une
  const depart = propre ? e : { confirmationSujet: ancien?.billetSujet ?? "", confirmationContenu: ancien?.billetContenu ?? "" };
  const initial = lireDoc(depart.confirmationContenu, reseaux) ?? billetParDefaut(reseaux, mentions);
  const qr = `data:image/png;base64,${(await pngQr("EXEMPLE-0000")).toString("base64")}`;
  const exemple = blocBillets([{ nom: "Nom de l’inscrit", code: "EXEMPLE-0000" }], "#", hex("chambre", principale)).replace("cid:qr-EXEMPLE-0000", qr);

  return (
    <div className="flex flex-col gap-3">
      <Link href={retour} className="self-start text-[13px] font-semibold text-muted no-underline hover:text-accent">← Courriels aux inscrits</Link>
      <form action={enregistrerCourrielBillet} className="grid gap-4 items-start grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px]">
        <input type="hidden" name="eventId" value={eventId} />
        <Panneau titre="Confirmation d’inscription" teinte="degrade">
          <div className="flex flex-col gap-3">
            <label className="block">
              <span className="block text-[12.5px] font-semibold text-muted mb-1">Objet du courriel</span>
              <input name="sujet" required maxLength={200} defaultValue={depart.confirmationSujet || SUJET_BILLET} className={CHAMP} />
            </label>
            <EditeurBlocs key={e.confirmationContenu} initial={initial} reseaux={reseaux} pied={mentions} logo={profil.logo} principale={principale} variables={VARIABLES_BILLET} insertion={exemple} mention={MENTION_BILLET} />
          </div>
        </Panneau>

        <div className="flex flex-col gap-4 lg:sticky lg:top-[88px]">
          <Panneau titre="Envoi" teinte="rouge" sousTitre={propre ? "Lettre de cet événement" : "Texte d’origine"}>
            <div className="flex flex-col gap-2">
              <button type="submit" name="intention" value="enregistrer" className="btn-action btn-action-sm"><Check size={14} /> Enregistrer</button>
              <button type="submit" name="intention" value="essai" className="btn-contour btn-contour-sm text-ink"><Send size={14} /> M’envoyer un essai</button>
              {propre ? (
                <button type="submit" formAction={retablirCourrielBillet} formNoValidate className="btn-contour btn-contour-sm text-ink"><RotateCcw size={14} /> Revenir au texte d’origine</button>
              ) : null}
            </div>
          </Panneau>
        </div>
      </form>
    </div>
  );
}
