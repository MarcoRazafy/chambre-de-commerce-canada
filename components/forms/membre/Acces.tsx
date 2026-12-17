"use client";

import { Check, RotateCcw, Send, Trash2, X } from "lucide-react";
import { Modal } from "@/components/Modal";
import { INPUT } from "@/components/champ-style";
import { CancelButton, Field, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { donnerAcces, deleteMember, reconsidererCandidature, rejectCandidature, renvoyerInvitation } from "@/lib/actions/membres/acces";
import { BTN_DANGER } from "@/components/forms/membre/commun";

export function AccederButton({
  memberId,
  nom,
  candidature = false,
  renvoi = false,
  retour,
  large = false,
}: {
  memberId: string;
  nom: string;
  candidature?: boolean;
  renvoi?: boolean;
  retour: string;
  large?: boolean;
}) {
  const champs = (
    <>
      <input type="hidden" name="memberId" value={memberId} />
      <input type="hidden" name="retour" value={retour} />
    </>
  );
  const largeur = large ? "w-full justify-center" : "";

  if (!candidature) {
    return (
      <form action={donnerAcces} className={large ? "w-full" : ""}>
        {champs}
        <SubmitButton
          sm
          variant={renvoi ? "line" : "primary"}
          pendingLabel="Envoi…"
          className={`${largeur} whitespace-nowrap`}
          title={
            renvoi
              ? "Renvoyer le lien pour créer son mot de passe"
              : "Envoyer le lien pour créer son mot de passe"
          }
        >
          <Send size={13} /> {renvoi ? "Renvoyer" : "Envoyer l’accès"}
        </SubmitButton>
      </form>
    );
  }

  return (
    <Modal
      title="Valider la demande et donner l’accès"
      trigger={(ouvrir) => (
        <button
          type="button"
          onClick={ouvrir}
          className={`btn-action btn-action-sm whitespace-nowrap ${largeur}`}
        >
          <Check size={14} /> Envoyer l’accès
        </button>
      )}
    >
      {(fermer) => (
        <form action={donnerAcces}>
          {champs}
          <ModalBody>
            <p className="text-[13.6px] text-muted m-0">
              La demande de <b className="text-ink">{nom}</b> sera validée :
              elle passe en adhésion, en attente du règlement de la cotisation.
              Son contact reçoit un e-mail pour créer son mot de passe et se
              connecter.
            </p>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Envoi…">
              <Check size={14} /> Valider et envoyer l’accès
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

export function RejectButton({
  memberId,
  nom,
}: {
  memberId: string;
  nom: string;
}) {
  return (
    <Modal
      title="Refuser la demande"
      trigger={(ouvrir) => (
        <button onClick={ouvrir} className={BTN_DANGER}>
          <X size={14} /> Refuser la demande
        </button>
      )}
    >
      {(fermer) => (
        <form action={rejectCandidature}>
          <input type="hidden" name="memberId" value={memberId} />
          <ModalBody>
            <p className="text-[13.6px] text-muted m-0">
              La demande de <b className="text-ink">{nom}</b> passe en « refusée
              ». Le dossier reste au back-office, sous l’onglet du même nom :
              rien n’en paraît côté membre, et son auteur ne peut pas ouvrir de
              session. Vous pourrez revenir sur ce refus, ou supprimer la fiche
              pour de bon.
            </p>
            <Field
              label="Commentaire"
              hint="Visible de l’équipe seulement : le demandeur ne le reçoit pas."
            >
              <textarea
                name="commentaire"
                required
                maxLength={2000}
                rows={4}
                placeholder="Pourquoi cette demande n’est pas validée…"
                className={`${INPUT} resize-y`}
              />
            </Field>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton variant="danger" pendingLabel="Refus…">
              <X size={14} /> Refuser la demande
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

export function ReconsidererButton({
  memberId,
  nom,
}: {
  memberId: string;
  nom: string;
}) {
  return (
    <Modal
      title="Reconsidérer la demande"
      trigger={(ouvrir) => (
        <button onClick={ouvrir} className="btn-contour btn-contour-sm">
          <RotateCcw size={14} /> Reconsidérer
        </button>
      )}
    >
      {(fermer) => (
        <form action={reconsidererCandidature}>
          <input type="hidden" name="memberId" value={memberId} />
          <ModalBody>
            <p className="m-0 text-[13.6px] text-muted">
              La demande de <b className="text-ink">{nom}</b> repasse à
              l’examen, avec tout ce qu’elle contenait. Vous pourrez la valider
              ou la refuser de nouveau.
            </p>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="…">
              <RotateCcw size={14} /> Remettre à l’examen
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

export function RenvoyerInvitationButton({
  contactId,
  retour,
}: {
  contactId: string;
  retour: string;
}) {
  return (
    <form action={renvoyerInvitation}>
      <input type="hidden" name="contactId" value={contactId} />
      <input type="hidden" name="retour" value={retour} />
      <SubmitButton
        sm
        variant="line"
        pendingLabel="Envoi…"
        title="Jamais connecté : renvoyer le lien pour choisir son mot de passe"
      >
        <Send size={13} /> Renvoyer l’invitation
      </SubmitButton>
    </form>
  );
}

export function DeleteMemberButton({
  memberId,
  nom,
  lien = false,
}: {
  memberId: string;
  nom: string;
  /** Un lien rouge au lieu du bouton pleine largeur. */
  lien?: boolean;
}) {
  return (
    <Modal
      title="Supprimer ce membre"
      trigger={(ouvrir) => (
        <button
          onClick={ouvrir}
          className={
            lien
              ? "inline-flex items-center gap-1.5 border-0 bg-transparent p-0 cursor-pointer text-[12.8px] font-semibold text-bad hover:underline"
              : BTN_DANGER
          }
        >
          <Trash2 size={14} /> Supprimer ce membre
        </button>
      )}
    >
      {(fermer) => (
        <form action={deleteMember}>
          <input type="hidden" name="memberId" value={memberId} />
          <ModalBody>
            <p className="text-[13.6px] text-muted m-0">
              <b className="text-ink">{nom}</b> sera retiré de l’annuaire avec
              ses produits, ses inscriptions et ses accès. Ses factures, pièces
              comptables, restent dans les paiements, à son nom.
            </p>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton variant="danger" pendingLabel="Suppression…">
              <Trash2 size={14} /> Supprimer définitivement
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}
