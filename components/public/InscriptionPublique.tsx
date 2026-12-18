"use client";

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { ChoixBillet, premierBilletLibre } from "@/components/forms/ChoixBillet";
import { prixBillet, type Billet } from "@/lib/billets-evenement";
import { Modal } from "@/components/Modal";
import { INPUT } from "@/components/champ-style";
import { CancelButton, Field, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { ChampsCoordonnees } from "@/components/forms/EventForms";
import { inscriptionPublique } from "@/lib/actions/evenements/inscriptions";
import { fmtMoney } from "@/lib/format";

export function InscriptionPublique({
  chambre,
  event,
}: {
  chambre: string;
  event: {
    id: string;
    titre: string;
    lieu: string;
    restantes: number;
    afficherPlaces: boolean;
    enLigne: boolean;
    billets: Billet[];
  };
}) {
  // Le billet se choisit dans l'encadré, avant « S'inscrire » ; la fenêtre le reprend
  const [billet, setBillet] = useState(premierBilletLibre(event.billets));
  const parPersonne = billet?.prix ?? 0;
  const payant = parPersonne > 0;
  return (
    <div className="flex flex-col gap-4">
      {event.billets.length > 1 ? <ChoixBillet billets={event.billets} onChoix={setBillet} afficherPlaces={event.afficherPlaces} /> : null}
      <Modal
        title="Inscription à l’événement"
        trigger={(ouvrir) => (
          <button type="button" onClick={ouvrir} className="btn-action w-full">
            S’inscrire <ArrowRight size={16} />
          </button>
        )}
      >
        {(fermer) => (
          <form action={inscriptionPublique}>
            <input type="hidden" name="chambre" value={chambre} />
            <input type="hidden" name="eventId" value={event.id} />
            {billet ? <input type="hidden" name="billet" value={billet.id} /> : null}
            <ModalBody>
              <div>
                <div className="font-semibold text-[15px]">{event.titre}</div>
                <div className="text-[12.5px] text-muted">
                  {event.lieu}
                  {event.afficherPlaces
                    ? ` · ${event.restantes} place${event.restantes > 1 ? "s" : ""} restante${event.restantes > 1 ? "s" : ""}`
                    : ""}
                </div>
                {billet && event.billets.length > 1 ? (
                  <div className="mt-1 text-[13px] text-ink">
                    Billet <b>{billet.nom}</b> · {prixBillet(billet.prix)}
                  </div>
                ) : null}
              </div>

              <Field label="Nom de l’entreprise">
                <input
                  type="text"
                  name="entreprise"
                  required
                  maxLength={120}
                  autoComplete="organization"
                  placeholder="Votre entreprise — N/A à titre personnel"
                  className={INPUT}
                />
              </Field>

              <Field
                label="Nom du représentant"
                hint="Vous recevez votre QR code par e-mail."
              >
                <input
                  type="text"
                  name="representant"
                  required
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Prénom et nom"
                  className={INPUT}
                />
              </Field>

              <Field label="Fonction">
                <input
                  type="text"
                  name="fonction"
                  required
                  maxLength={80}
                  autoComplete="organization-title"
                  placeholder="Ex. Directrice commerciale"
                  className={INPUT}
                />
              </Field>

              <ChampsCoordonnees />

              {payant ? (
                <p className="text-[13px] text-warn bg-warn-soft rounded-[var(--radius-s)] px-3.5 py-3 m-0">
                  <b>À régler · {fmtMoney(parPersonne)} par personne</b>
                  <br />
                  {event.enLigne
                    ? "À l’étape suivante, vous choisissez comment régler."
                    : "À régler auprès de l’équipe de la Chambre avant l’événement."}
                </p>
              ) : null}
            </ModalBody>
            <ModalFooter>
              <CancelButton onClick={fermer} />
              <SubmitButton pendingLabel="Inscription…">
                {payant && event.enLigne ? (
                  <>
                    Suivant <ArrowRight size={14} />
                  </>
                ) : (
                  <>
                    <Check size={14} /> Confirmer l’inscription
                  </>
                )}
              </SubmitButton>
            </ModalFooter>
          </form>
        )}
      </Modal>
    </div>
  );
}
