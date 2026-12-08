"use client";

import { Plus } from "lucide-react";
import { Modal } from "@/components/Modal";
import { INPUT } from "@/components/champ-style";
import { CancelButton, Field, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { ajouterOffre } from "@/lib/actions/gm";

export function NouvelleOffre() {
  return (
    <Modal
      title="Nouvelle offre"
      trigger={(ouvrir) => (
        <button type="button" onClick={ouvrir} className="btn-action btn-action-sm">
          <Plus size={15} aria-hidden /> Nouvelle offre
        </button>
      )}
    >
      {(fermer) => (
        <form action={ajouterOffre}>
          <ModalBody>
            <Field label="Nom de l’offre">
              <input name="nom" required maxLength={60} autoFocus className={INPUT} />
            </Field>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Ajout…">
              <Plus size={15} aria-hidden /> Ajouter
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}
