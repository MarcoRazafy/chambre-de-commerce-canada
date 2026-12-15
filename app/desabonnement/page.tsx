import { CadreAuth } from "@/components/public/CadreAuth";
import { confirmerDesabonnement } from "@/lib/actions/desabonnement";
import { cadreChambre } from "@/lib/cadre-public";
import { avecChambre } from "@/lib/chambre-courante";
import { signatureValide } from "@/lib/newsletter";

/** Lien du bas d’une lettre : aux couleurs de la Chambre qui l’a envoyée (logo, barres, fond des pages publiques) quand le lien est valide */
export default async function Desabonnement({ searchParams }: { searchParams: Promise<{ e?: string; s?: string; c?: string; fait?: string }> }) {
  const { e = "", s = "", c = "", fait } = await searchParams;
  const ok = !!e && !!s && c.length <= 64 && signatureValide(e, s, c);
  const chambre = ok && c ? await avecChambre(c, cadreChambre).catch(() => null) : null;
  const titre = !ok ? "Lien invalide" : fait ? "Vous êtes désabonné(e)" : "Se désabonner de la lettre ?";
  return (
    <div className="marque">
      <CadreAuth chambre={chambre} bouton={null}>
        <div className="text-center">
          <h1 className="m-0 mb-3">{titre}</h1>
          <p className="m-0 text-[15px] text-muted">
            {ok ? `${e} ne recevra plus la lettre d’information.` : "Ce lien de désabonnement n’est pas valide. Écrivez-nous et nous vous retirerons de la liste."}
          </p>
          {ok && !fait ? (
            <form action={confirmerDesabonnement} className="mt-7">
              <input type="hidden" name="e" value={e} />
              <input type="hidden" name="s" value={s} />
              <input type="hidden" name="c" value={c} />
              <button type="submit" className="btn-action w-full">Confirmer le désabonnement</button>
            </form>
          ) : null}
        </div>
      </CadreAuth>
    </div>
  );
}
