import { CalendarClock, Save, Send } from "lucide-react";
import { Panneau } from "@/components/admin/ui";
import { enregistrerLettre } from "@/lib/actions/newsletter";
import { DELAI_MAX_JOURS, programmationParDefaut } from "@/lib/lettres";
import { PRESENCES, type Audience } from "@/lib/newsletter";
import { EditeurBlocs } from "@/components/newsletter/EditeurBlocs";
import { SauvegardeAuto } from "@/components/newsletter/SauvegardeAuto";
import { SelecteurTags } from "@/components/newsletter/SelecteurTags";
import { docBlanc, docDepuisTexte, lireDoc, VARIABLES_LETTRE } from "@/lib/lettre-blocs";
import { getParametres } from "@/lib/parametres";
import { couleurPrincipaleChambre, getProfilChambre } from "@/lib/profil-chambre";
import { getFuseau } from "@/lib/fuseau-chambre";
import { mentionFuseau } from "@/lib/fuseau";

const CHAMP = "w-full rounded-[var(--radius-s)] border border-line bg-surface text-ink px-3 py-2.5 text-[13.6px] outline-none focus:border-accent";

export async function EditeurLettre({
  lettre,
  audience,
  etiquettes,
  nbDestinataires,
  evenement = null,
  retour,
}: {
  lettre: { id?: string; sujet: string; contenu: string } | null;
  audience: Audience;
  etiquettes: string[];
  nbDestinataires: number | null;
  evenement?: { id: string; titre: string } | null;
  retour?: string;
}) {
  const fuseau = await getFuseau();
  const contenu = lettre?.contenu ?? "";
  const { reseaux, mentions } = await getParametres();
  const initial = lireDoc(contenu, reseaux) ?? (contenu.trim() ? docDepuisTexte(lettre?.sujet ?? "", contenu, reseaux, mentions) : docBlanc());
  return (
    <form action={enregistrerLettre} className="grid gap-4 items-start grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px]">
      {retour ? <input type="hidden" name="retour" value={retour} /> : null}
      <Panneau titre="La lettre" teinte="degrade">
        <div className="flex flex-col gap-3">
          <label className="block">
            <span className="block text-[12.5px] font-semibold text-muted mb-1">Objet du courriel</span>
            <input name="sujet" required maxLength={200} defaultValue={lettre?.sujet ?? ""} placeholder="Ex. Les rendez-vous de la Chambre en décembre" className={CHAMP} />
          </label>
          <EditeurBlocs initial={initial} reseaux={reseaux} pied={mentions} logo={(await getProfilChambre()).logo} principale={await couleurPrincipaleChambre()} variables={VARIABLES_LETTRE} />
        </div>
      </Panneau>

      <div className="flex flex-col gap-4 lg:sticky lg:top-[88px]">
        <Panneau titre="Envoi" teinte="rouge" sousTitre={nbDestinataires !== null ? `${nbDestinataires} destinataire${nbDestinataires > 1 ? "s" : ""} avec les tags enregistrés` : undefined}>
          <div className="flex flex-col gap-4">
            {evenement ? (
              <div>
                <input type="hidden" name="evenement" value={evenement.id} />
                <div className="text-[12.5px] font-semibold text-ink mb-1">Envoyer aux participants de « {evenement.titre} »</div>
                <SelecteurTags name="presences" options={PRESENCES.map(([k]) => k)} libelles={Object.fromEntries(PRESENCES)} initiaux={audience.presences ?? ["inscrits"]} bouton="Ajouter un tag" />
              </div>
            ) : (
              <>
                <div>
                  <div className="text-[12.5px] font-semibold text-ink mb-1">Envoyer aux entreprises avec le tag</div>
                  <SelecteurTags name="etiquettes" options={etiquettes} initiaux={audience.etiquettes} bouton="Ajouter un tag" />
                  <p className="m-0 mt-1.5 text-[11.5px] text-faint">Sans tag : tous les membres et les contacts sans entreprise.</p>
                </div>
                <div>
                  <div className="text-[12.5px] font-semibold text-ink mb-1">Ne pas envoyer aux entreprises avec le tag</div>
                  <SelecteurTags name="exclus" ton="gris" options={etiquettes} initiaux={audience.exclus} bouton="Exclure un tag" />
                </div>
              </>
            )}

            <div className="pt-4 border-t border-line flex flex-col gap-2">
              <button type="submit" name="intention" value="envoyer" className="btn-action btn-action-sm"><Send size={14} /> Envoyer maintenant</button>
              <div className="flex flex-wrap gap-2">
                <input type="datetime-local" name="programmeeLe" defaultValue={programmationParDefaut(new Date(), fuseau)} aria-label={`Date et heure d’envoi (${mentionFuseau(fuseau)})`} className={`${CHAMP} flex-1 min-w-[200px]`} />
                <button type="submit" name="intention" value="programmer" className="btn-contour btn-contour-sm text-ink shrink-0" title={`Envoi automatique à la date choisie (${mentionFuseau(fuseau)}, jusqu’à ${DELAI_MAX_JOURS} jours à l’avance)`}><CalendarClock size={14} /> Programmer</button>
              </div>
            </div>
            <button type="submit" name="intention" value="enregistrer" className="btn-contour btn-contour-sm text-ink"><Save size={14} /> Enregistrer le brouillon</button>
            <SauvegardeAuto id={lettre?.id} adresse={retour ? `${retour}&lettre=` : undefined} />
          </div>
        </Panneau>
      </div>
    </form>
  );
}
