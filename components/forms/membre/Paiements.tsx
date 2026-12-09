"use client";

import { Bell, Check, CreditCard, Pencil } from "lucide-react";
import { useState } from "react";
import { Modal } from "@/components/Modal";
import { INPUT } from "@/components/champ-style";
import { CancelButton, Field, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { modifierDateReglement } from "@/lib/actions/factures";
import { modifierExceptionRetard, registerPayment, sendReminder } from "@/lib/actions/membres/paiements";
import { fmtMontant, libelleFormule, type Formule } from "@/lib/membership";
import { modesSaisie } from "@/lib/modes-saisie";
import { BTN_PRIMARY } from "@/components/forms/membre/commun";

export function RegisterPaymentButton({
  memberId,
  premier,
  nom,
  formule,
  retour,
  compact = false,
  formules = [],
  mobileMoney = false,
}: {
  memberId: string;
  premier: boolean;
  nom: string;
  formule: Formule | null;
  retour?: string;
  compact?: boolean;
  formules?: Formule[];
  mobileMoney?: boolean;
}) {
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [choisie, setChoisie] = useState<Formule | null>(formule ?? formules[0] ?? null);

  if (!choisie) {
    return (
      <Modal
        title="Enregistrer le paiement"
        trigger={(ouvrir) =>
          compact ? (
            <button onClick={ouvrir} className="btn-action btn-action-sm whitespace-nowrap">
              <Check size={14} /> Confirmer le paiement
            </button>
          ) : (
            <button
              onClick={ouvrir}
              className={`${BTN_PRIMARY} w-full justify-center text-[12.4px] px-[11px] py-1.5`}
            >
              <CreditCard size={14} /> Enregistrer le paiement
            </button>
          )
        }
      >
        {(fermer) => (
          <>
            <ModalBody>
              <p className="m-0 text-[14px]">
                Aucune formule n’est encore choisie pour <strong>{nom}</strong>.
              </p>
              <p className="m-0 text-[13px] text-muted">
                Ajoutez d’abord une formule dans Mon entreprise, rubrique « Formules d’adhésion ».
              </p>
            </ModalBody>
            <ModalFooter>
              <CancelButton onClick={fermer} />
            </ModalFooter>
          </>
        )}
      </Modal>
    );
  }

  const { montant, devise } = choisie;
  return (
    <Modal
      title="Enregistrer le paiement"
      trigger={(ouvrir) =>
        compact ? (
          <button onClick={ouvrir} className="btn-action btn-action-sm whitespace-nowrap">
            <Check size={14} /> Confirmer le paiement
          </button>
        ) : (
          <button
            onClick={ouvrir}
            className={`${BTN_PRIMARY} w-full justify-center text-[12.4px] px-[11px] py-1.5`}
          >
            <CreditCard size={14} />{" "}
            {premier ? "Enregistrer le paiement" : "Enregistrer un règlement"}
          </button>
        )
      }
    >
      {(fermer) => (
        <form action={registerPayment}>
          <input type="hidden" name="memberId" value={memberId} />
          {retour ? <input type="hidden" name="retour" value={retour} /> : null}
          <ModalBody>
            <p className="text-[13px] text-muted m-0">
              {premier
                ? `Confirmez le règlement de la cotisation pour activer l’accès complet de ${nom}.`
                : `Enregistrez un règlement pour ${nom}.`}
            </p>
            {!formule ? (
              <Field label="Formule">
                <select
                  name="formuleId"
                  className={INPUT}
                  value={choisie.id}
                  onChange={(e) => setChoisie(formules.find((f) => f.id === e.target.value) ?? choisie)}
                >
                  {formules.map((f) => (
                    <option key={f.id} value={f.id}>
                      {libelleFormule(f)} · {fmtMontant(f.montant, f.devise)} par an
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label="Mode de paiement">
              <select name="mode" className={INPUT} defaultValue="Espèces">
                {modesSaisie(mobileMoney).map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </Field>
            <div className="grid gap-3.5 md:grid-cols-2">
              <Field
                label={`Montant (${devise === "CAD" ? "$ CAD" : "Ariary"})`}
                hint={`${libelleFormule(choisie)} : ${fmtMontant(montant, devise)} par an`}
              >
                <input
                  key={choisie.id}
                  type="number"
                  name="montant"
                  defaultValue={montant}
                  className={INPUT}
                />
                <input type="hidden" name="devise" value={devise} />
              </Field>
              <Field label="Date du paiement">
                <input
                  type="date"
                  name="date"
                  defaultValue={aujourdhui}
                  className={INPUT}
                />
              </Field>
            </div>
            <Field label="Note interne (optionnel)">
              <input
                type="text"
                name="note"
                placeholder="Ex. reçu remis en main propre"
                className={INPUT}
              />
            </Field>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Enregistrement…">
              <Check size={14} /> Confirmer le paiement
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

export function ReminderButton({ memberId }: { memberId: string }) {
  return (
    <form action={sendReminder}>
      <input type="hidden" name="memberId" value={memberId} />
      <SubmitButton
        sm
        variant="line"
        pendingLabel="Envoi…"
        className="w-full justify-center"
      >
        <Bell size={14} /> Envoyer une relance
      </SubmitButton>
    </form>
  );
}

export function ModifierReglementButton({
  memberId,
  nom,
  date,
}: {
  memberId: string;
  nom: string;
  date: string;
}) {
  return (
    <Modal
      title="Date du dernier règlement"
      trigger={(ouvrir) => (
        <button
          type="button"
          onClick={ouvrir}
          aria-label={`Modifier la date du dernier règlement de ${nom}`}
          title="Modifier la date du règlement"
          className="shrink-0 w-6 h-6 rounded-[var(--radius-s)] border border-line bg-surface flex items-center justify-center text-muted cursor-pointer hover:text-ink hover:border-faint"
        >
          <Pencil size={12} />
        </button>
      )}
    >
      {(fermer) => (
        <form action={modifierDateReglement}>
          <input type="hidden" name="memberId" value={memberId} />
          <ModalBody>
            <Field
              label="Cotisation réglée le"
              hint="Le renouvellement suit : un an après cette date, jour pour jour. La facture correspondante est corrigée avec elle."
            >
              <input
                type="date"
                name="date"
                required
                defaultValue={date}
                className={INPUT}
              />
            </Field>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Enregistrement…">
              <Check size={14} /> Enregistrer
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

export function ModifierExceptionRetardButton({
  memberId,
  nom,
  jamaisRestreint,
}: {
  memberId: string;
  nom: string;
  jamaisRestreint: boolean;
}) {
  return (
    <Modal
      title="Restriction en cas de retard"
      trigger={(ouvrir) => (
        <button
          type="button"
          onClick={ouvrir}
          aria-label={`Modifier la restriction de ${nom} en cas de retard`}
          title="Modifier la restriction"
          className="shrink-0 w-6 h-6 rounded-[var(--radius-s)] border border-line bg-surface flex items-center justify-center text-muted cursor-pointer hover:text-ink hover:border-faint"
        >
          <Pencil size={12} />
        </button>
      )}
    >
      {(fermer) => (
        <form action={modifierExceptionRetard}>
          <input type="hidden" name="memberId" value={memberId} />
          <ModalBody>
            <label className="flex items-center gap-2.5 text-[13.5px] text-ink cursor-pointer">
              <input
                type="checkbox"
                name="jamaisRestreint"
                defaultChecked={jamaisRestreint}
                className="size-4 accent-[var(--accent)]"
              />
              Ne jamais restreindre ce membre
            </label>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Enregistrement…">
              <Check size={14} /> Enregistrer
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}
