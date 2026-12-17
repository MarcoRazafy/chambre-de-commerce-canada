"use client";

import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/Modal";
import { INPUT } from "@/components/champ-style";
import { CancelButton, Field, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { addContact, removeContact, updateContact } from "@/lib/actions/membres/contacts";
import type { Contact } from "@/lib/types";
import { BTN_LINE, ChampImage } from "@/components/forms/membre/commun";

const ICONE_CADRE =
  "w-7 h-7 rounded-md border border-line bg-transparent text-faint flex items-center justify-center cursor-pointer transition-colors shrink-0";
const ICONE_NUE =
  "w-8 h-8 rounded-md border-0 bg-transparent text-faint flex items-center justify-center cursor-pointer transition-colors hover:bg-surface-2 shrink-0";

export function AddContactButton({
  memberId,
  retour = "/membre/profil",
}: {
  memberId: string;
  retour?: string;
}) {
  return (
    <Modal
      title="Ajouter un contact"
      trigger={(ouvrir) => (
        <button
          onClick={ouvrir}
          className={`${BTN_LINE} text-[12.4px] px-[11px] py-1.5`}
        >
          <Plus size={14} /> Ajouter un contact
        </button>
      )}
    >
      {(fermer) => (
        <form action={addContact}>
          <input type="hidden" name="memberId" value={memberId} />
          <input type="hidden" name="retour" value={retour} />
          <ModalBody>
            <Field label="Nom et prénom">
              <input type="text" name="nom" required className={INPUT} />
            </Field>
            <Field label="Fonction" hint="Par exemple : Responsable export.">
              <input
                type="text"
                name="fonction"
                placeholder="Contact"
                className={INPUT}
              />
            </Field>
            <div className="grid gap-3.5 md:grid-cols-2">
              <Field
                label="Courriel"
                hint="Il recevra un lien pour choisir son mot de passe."
              >
                <input type="email" name="email" required className={INPUT} />
              </Field>
              <Field label="Téléphone">
                <input
                  type="tel"
                  name="tel"
                  placeholder="+ indicatif et numéro"
                  className={INPUT}
                />
              </Field>
            </div>
            <div className="max-w-[180px]">
              <ChampImage
                name="photo"
                label="Portrait"
                hint="Facultatif. À défaut, les initiales font l’avatar."
                apercu={null}
                ratio="aspect-square"
                rond
              />
            </div>
            <label className="flex items-start gap-2.5 mt-1 cursor-pointer">
              <input
                type="checkbox"
                name="principal"
                className="mt-0.5 accent-[var(--accent)]"
              />
              <span className="text-[12.8px] text-muted">
                <b className="text-ink font-semibold">
                  Faire de cette personne le contact principal.
                </b>{" "}
                C’est elle que la chambre joindra en premier. L’ancien référent
                perd ce rôle, sans quitter la liste.
              </span>
            </label>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Ajout…">
              <Check size={14} /> Ajouter
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

export function RemoveContactButton({
  contactId,
  nom,
  retour = "/membre/profil",
  nu = false,
}: {
  contactId: string;
  nom: string;
  retour?: string;
  /** Icône seule, sans cadre. */
  nu?: boolean;
}) {
  return (
    <Modal
      title="Retirer ce contact"
      trigger={(ouvrir) => (
        <button
          onClick={ouvrir}
          aria-label={`Retirer ${nom}`}
          className={`${nu ? ICONE_NUE : ICONE_CADRE} ${nu ? "hover:text-bad" : "hover:border-bad-soft hover:text-bad"}`}
        >
          <Trash2 size={13} />
        </button>
      )}
    >
      {(fermer) => (
        <form action={removeContact}>
          <input type="hidden" name="contactId" value={contactId} />
          <input type="hidden" name="retour" value={retour} />
          <ModalBody>
            <p className="m-0 text-[13.6px] leading-relaxed">
              Retirer <b>{nom}</b> des contacts de l’entreprise ? La chambre ne
              pourra plus la joindre par cette fiche.
            </p>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Retrait…" variant="danger">
              <Trash2 size={14} /> Retirer
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

export function EditContactButton({
  contact,
  seul,
  retour = "/membre/profil",
  nu = false,
}: {
  contact: Contact;
  seul: boolean;
  retour?: string;
  /** Icône seule, sans cadre. */
  nu?: boolean;
}) {
  return (
    <Modal
      title="Modifier le contact"
      trigger={(ouvrir) => (
        <button
          onClick={ouvrir}
          aria-label={`Modifier ${contact.nom}`}
          className={`${nu ? ICONE_NUE : ICONE_CADRE} ${nu ? "hover:text-accent" : "hover:border-accent hover:text-accent"}`}
        >
          <Pencil size={13} />
        </button>
      )}
    >
      {(fermer) => (
        <form action={updateContact}>
          <input type="hidden" name="contactId" value={contact.id} />
          <input type="hidden" name="retour" value={retour} />
          <ModalBody>
            <div className="flex gap-4 items-start">
              <div className="w-[120px] shrink-0">
                <ChampImage
                  name="photo"
                  label="Portrait"
                  apercu={contact.photo}
                  ratio="aspect-square"
                  rond
                />
              </div>
              <div className="flex-1 flex flex-col gap-3.5 min-w-0">
                <Field label="Nom et prénom">
                  <input
                    type="text"
                    name="nom"
                    defaultValue={contact.nom}
                    required
                    className={INPUT}
                  />
                </Field>
                <Field label="Fonction">
                  <input
                    type="text"
                    name="fonction"
                    defaultValue={contact.fonction}
                    className={INPUT}
                  />
                </Field>
              </div>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              <Field label="Courriel">
                <input
                  type="email"
                  name="email"
                  defaultValue={contact.email}
                  required
                  className={INPUT}
                />
              </Field>
              <Field label="Téléphone">
                <input
                  type="tel"
                  name="tel"
                  defaultValue={contact.tel ?? ""}
                  className={INPUT}
                />
              </Field>
            </div>
            <label className="flex items-start gap-2.5 mt-1 cursor-pointer">
              <input
                type="checkbox"
                name="principal"
                defaultChecked={contact.principal}
                disabled={seul}
                className="mt-0.5 accent-[var(--accent)]"
              />
              <span className="text-[12.8px] text-muted">
                <b className="text-ink font-semibold">Contact principal.</b>{" "}
                {seul
                  ? "Seul contact de l’entreprise, cette personne le reste tant qu’une autre n’a pas été ajoutée."
                  : "L’ancien référent perd ce rôle, sans quitter la liste."}
              </span>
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
