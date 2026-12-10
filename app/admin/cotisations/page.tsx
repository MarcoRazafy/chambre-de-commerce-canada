import { Eye, Lock, LockOpen, Save } from "lucide-react";
import { EnTeteAdmin, Panneau } from "@/components/admin/ui";
import { AVANT_SUFFIXE, AvecSuffixe, PiedReglages, Section } from "@/components/admin/reglages";
import { INPUT } from "@/components/champ-style";
import { Field, SubmitButton } from "@/components/form-bits";
import { Saillant } from "@/components/ui";
import { enregistrerDelais } from "@/lib/actions/parametres";
import { estAdministrateur } from "@/lib/autorisations";
import { DELAI_MAX } from "@/lib/delais";
import { getDelais } from "@/lib/delais-chambre";
import { getCurrentUser } from "@/lib/session";

const RESTRICTIONS = [
  { v: "lecture", titre: "Lecture seule", detail: "Le membre consulte tout, sans s’inscrire, réserver ni télécharger", Icone: Eye },
  { v: "blocage", titre: "Accès bloqué", detail: "Seuls le profil et les cotisations restent ouverts", Icone: Lock },
  { v: "aucune", titre: "Ne jamais restreindre", detail: "Accès complet, quel que soit le retard", Icone: LockOpen },
] as const;

export default async function Cotisations() {
  const [moi, delais] = await Promise.all([getCurrentUser("admin"), getDelais()]);
  const gere = estAdministrateur(moi);

  return (
    <>
      <EnTeteAdmin surtitre="Finances" titre={<Saillant>Cotisations</Saillant>} />

      <form action={enregistrerDelais}>
        <Panneau titre="Délais de paiement" sousTitre="Quand une facture passe en retard, et ce qui arrive à un membre en retard" teinte="rouge">
          <fieldset disabled={!gere} className="group/delais m-0 p-0 border-0 min-w-0 flex flex-col gap-4">
            {!gere ? (
              <p className="m-0 flex items-center gap-2 text-[13px] text-muted"><Lock size={14} aria-hidden /> Réservé aux admins.</p>
            ) : null}
            <Section id="reglage-delais" titre="Délais">
              <div className="grid gap-4 sm:grid-cols-2 sm:max-w-[600px]">
                <Field label="Délai de règlement">
                  <AvecSuffixe suffixe="jours">
                    <input name="delaiReglement" type="number" inputMode="numeric" min={1} max={DELAI_MAX} required defaultValue={delais.reglement} className={`${INPUT} ${AVANT_SUFFIXE}`} />
                  </AvecSuffixe>
                </Field>
                <div className="transition-opacity group-has-[input[value=aucune]:checked]/delais:opacity-45">
                  <Field label="Restriction après">
                    <AvecSuffixe suffixe="jours de retard">
                      <input name="delaiBlocage" type="number" inputMode="numeric" min={1} max={DELAI_MAX} required defaultValue={delais.blocage} className={`${INPUT} ${AVANT_SUFFIXE}`} />
                    </AvecSuffixe>
                  </Field>
                </div>
              </div>
            </Section>
            <Section id="reglage-restriction" titre="Après ce délai">
              <div role="radiogroup" aria-labelledby="reglage-restriction" className="grid gap-3 md:grid-cols-3">
                {RESTRICTIONS.map(({ v, titre, detail, Icone }) => (
                  <label
                    key={v}
                    className="group/choix relative flex gap-3 rounded-[var(--radius-m)] border border-line bg-surface p-4 pr-10 cursor-pointer transition-colors hover:border-line-champ has-[:checked]:border-accent has-[:checked]:bg-accent-soft/60"
                  >
                    <input type="radio" name="restrictionRetard" value={v} defaultChecked={delais.restriction === v} className="absolute right-4 top-4 m-0 size-4 accent-[var(--accent)]" />
                    <span className="grid place-items-center size-9 shrink-0 rounded-[10px] bg-surface-2 text-muted transition-colors group-has-[:checked]/choix:bg-accent group-has-[:checked]/choix:text-white" aria-hidden>
                      <Icone size={17} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold text-ink">{titre}</span>
                      <span className="block mt-0.5 text-[12.5px] leading-snug text-muted">{detail}</span>
                    </span>
                  </label>
                ))}
              </div>
            </Section>
            {gere ? (
              <PiedReglages>
                <SubmitButton pendingLabel="Enregistrement…"><Save size={15} /> Enregistrer</SubmitButton>
              </PiedReglages>
            ) : null}
          </fieldset>
        </Panneau>
      </form>
    </>
  );
}
