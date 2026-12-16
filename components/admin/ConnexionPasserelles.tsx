"use client";

import { ArrowRight, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { Modal } from "@/components/Modal";
import { INPUT } from "@/components/champ-style";
import { BOUTON_PASSERELLE } from "@/components/admin/reglages";
import { CancelButton, Field, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { connecterPaypal, connecterStripe } from "@/lib/actions/parametres";

function Etapes({ children }: { children: ReactNode }) {
  return <ol className="m-0 pl-5 list-decimal flex flex-col gap-2 text-[13.5px] leading-relaxed text-ink marker:text-muted marker:font-semibold">{children}</ol>;
}

export function ConnexionStripe({ enCours, oauth }: { enCours: boolean; oauth: boolean }) {
  return (
    <Modal
      title="Connecter votre compte Stripe"
      trigger={(ouvrir) => (
        <button type="button" onClick={ouvrir} className={BOUTON_PASSERELLE}>
          {enCours ? "Terminer l’inscription" : "Connecter"} <ArrowRight size={16} aria-hidden />
        </button>
      )}
    >
      {(fermer) => (
        <form action={connecterStripe}>
          <ModalBody>
            {oauth ? (
              <Etapes>
                <li>Cliquez sur « Continuer vers Stripe » : la page sécurisée de Stripe s’ouvre.</li>
                <li>Connectez-vous à votre compte Stripe, ou créez-en un avec l’adresse e-mail de la Chambre.</li>
                <li>Autorisez la connexion : vous revenez ici et la carte affiche « Connecté ».</li>
              </Etapes>
            ) : (
              <Etapes>
                <li>Cliquez sur « Continuer vers Stripe » : la page sécurisée de Stripe s’ouvre.</li>
                <li>Connectez-vous à votre compte Stripe, ou créez-en un avec l’adresse e-mail de la Chambre.</li>
                <li>Renseignez la Chambre : l’entreprise, son représentant et le compte bancaire qui recevra les paiements.</li>
                <li>Validez : vous revenez ici et la carte affiche « Connecté ».</li>
              </Etapes>
            )}
            <p className="m-0 text-[12.5px] text-muted">Les cotisations payées par carte arrivent directement sur le compte Stripe de la Chambre.</p>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Ouverture de Stripe…">
              <ExternalLink size={14} aria-hidden /> Continuer vers Stripe
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

export function ConnexionPaypal() {
  return (
    <Modal
      title="Connecter votre compte PayPal"
      trigger={(ouvrir) => (
        <button type="button" onClick={ouvrir} className={BOUTON_PASSERELLE}>
          Connecter <ArrowRight size={16} aria-hidden />
        </button>
      )}
    >
      {(fermer) => (
        <form action={connecterPaypal}>
          <ModalBody>
            <Etapes>
              <li>
                Connectez-vous sur{" "}
                <a href="https://developer.paypal.com/dashboard/applications/live" target="_blank" rel="noopener noreferrer" className="text-ink underline">developer.paypal.com</a>{" "}
                avec le compte PayPal Business de la Chambre.
              </li>
              <li>Dans « Apps &amp; Credentials », en mode « Live », ouvrez votre application ou créez-en une.</li>
              <li>Copiez le Client ID et le Secret, collez-les ci-dessous, puis cliquez sur « Connecter ».</li>
            </Etapes>
            <Field label="Client ID">
              <input name="clientId" required maxLength={200} autoComplete="off" spellCheck={false} className={INPUT} />
            </Field>
            <Field label="Secret">
              <input type="password" name="secret" required maxLength={200} autoComplete="off" spellCheck={false} className={INPUT} />
            </Field>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Vérification chez PayPal…">Connecter</SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}
