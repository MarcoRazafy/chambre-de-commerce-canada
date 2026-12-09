"use client";

import { Check, Pencil, Plus } from "lucide-react";
import { OptionsFormules } from "@/components/OptionsFormules";
import { OptionsSecteurs } from "@/components/OptionsSecteurs";
import { Modal } from "@/components/Modal";
import { INPUT } from "@/components/champ-style";
import { CancelButton, Field, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { createMember, modifierDateAdhesion, modifierFormule } from "@/lib/actions/membres/adhesion";
import type { Formule } from "@/lib/membership";
import { BTN_PRIMARY } from "@/components/forms/membre/commun";

export function AddMemberButton({ formules }: { formules: Formule[] }) {
  return (
    <Modal
      title="Ajouter un membre"
      trigger={(ouvrir) => (
        <button
          onClick={ouvrir}
          className={`${BTN_PRIMARY} text-[13.4px] px-[15px] py-[9px]`}
        >
          <Plus size={15} /> Ajouter un membre
        </button>
      )}
    >
      {(fermer) => (
        <form action={createMember}>
          <ModalBody>
            <Field label="Type de membre">
              <select name="type" className={INPUT} defaultValue="morale">
                <option value="morale">Entreprise (personne morale)</option>
                <option value="physique">
                  Indépendant (personne physique)
                </option>
              </select>
            </Field>
            <Field
              label="Nom de l’entreprise"
              hint="Pour un indépendant, laissez vide pour reprendre le nom de la personne."
            >
              <input
                type="text"
                name="nom"
                placeholder="Ex. Zafy Design"
                className={INPUT}
              />
            </Field>
            <div className="grid gap-3.5 md:grid-cols-2">
              <Field label="Secteur d’activité">
                <select name="secteur" defaultValue="" className={INPUT}>
                  <OptionsSecteurs />
                </select>
              </Field>
              <Field label="Ville">
                <input
                  type="text"
                  name="ville"
                  placeholder="Antananarivo"
                  className={INPUT}
                />
              </Field>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              <Field label="Représentant / contact clé">
                <input
                  type="text"
                  name="rep"
                  placeholder="Nom complet"
                  className={INPUT}
                />
              </Field>
              <Field label="Fonction">
                <input
                  type="text"
                  name="repTitre"
                  placeholder="Ex. Directrice Générale"
                  className={INPUT}
                />
              </Field>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              <Field
                label="Courriel"
                hint="Son accès lui sera envoyé ici, par « Envoyer l’accès »."
              >
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="contact@entreprise.com"
                  className={INPUT}
                />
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
            <Field label="Description">
              <textarea
                name="desc"
                rows={3}
                placeholder="Courte description de l’activité…"
                className={INPUT}
              />
            </Field>
            <Field
              label="Formule d’adhésion"
              hint="Elle fixe le montant attendu et la devise de ses factures. Laissée à définir, aucune cotisation n’est réclamée."
            >
              <select name="formule" className={INPUT} defaultValue="">
                <OptionsFormules formules={formules} vide="À définir — le membre choisira" />
              </select>
            </Field>
            <Field label="Statut à la création">
              <select name="statut" className={INPUT} defaultValue="en_attente">
                <option value="a_jour">À jour (adhésion payée)</option>
                <option value="en_attente">En attente de paiement</option>
              </select>
            </Field>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Ajout…">
              <Plus size={14} /> Ajouter le membre
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

export function ModifierFormuleButton({
  memberId,
  nom,
  formule,
  formules,
}: {
  memberId: string;
  nom: string;
  formule: string | null;
  formules: Formule[];
}) {
  return (
    <Modal
      title="Formule d’adhésion"
      trigger={(ouvrir) => (
        <button
          type="button"
          onClick={ouvrir}
          aria-label={`Modifier la formule de ${nom}`}
          title="Modifier la formule"
          className="shrink-0 w-6 h-6 rounded-[var(--radius-s)] border border-line bg-surface flex items-center justify-center text-muted cursor-pointer hover:text-ink hover:border-faint"
        >
          <Pencil size={12} />
        </button>
      )}
    >
      {(fermer) => (
        <form action={modifierFormule}>
          <input type="hidden" name="memberId" value={memberId} />
          <ModalBody>
            <Field
              label="Formule"
              hint="Elle fixe le montant attendu et la devise des prochaines factures. Les factures déjà émises ne bougent pas."
            >
              <select
                name="formule"
                required
                defaultValue={formule ?? ""}
                className={INPUT}
              >
                <OptionsFormules formules={formules} vide="Aucune formule choisie" />
              </select>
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

export function ModifierAdhesionButton({
  memberId,
  nom,
  adhesion,
}: {
  memberId: string;
  nom: string;
  adhesion: string;
}) {
  return (
    <Modal
      title="Date d’adhésion"
      trigger={(ouvrir) => (
        <button
          type="button"
          onClick={ouvrir}
          aria-label={`Modifier la date d’adhésion de ${nom}`}
          title="Modifier la date d’adhésion"
          className="shrink-0 w-6 h-6 rounded-[var(--radius-s)] border border-line bg-surface flex items-center justify-center text-muted cursor-pointer hover:text-ink hover:border-faint"
        >
          <Pencil size={12} />
        </button>
      )}
    >
      {(fermer) => (
        <form action={modifierDateAdhesion}>
          <input type="hidden" name="memberId" value={memberId} />
          <ModalBody>
            <Field
              label="Membre depuis"
              hint="Elle fixe l’ancienneté affichée, et le renouvellement tant qu’aucune cotisation n’est réglée."
            >
              <input
                type="date"
                name="adhesion"
                required
                defaultValue={adhesion}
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
