"use client";

import { Ban, ReceiptText } from "lucide-react";
import { Modal } from "@/components/Modal";
import { INPUT } from "@/components/champ-style";
import { CancelButton, Field, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { annulerFacture, emettreAvoir } from "@/lib/actions/gm";

type Facture = { id: string; numero: string; total: string };

const DECLENCHEUR = "btn-contour btn-contour-sm text-ink hover:bg-surface-2 whitespace-nowrap";

function Entete({ nom, facture }: { nom: string; facture: Facture }) {
  return (
    <>
      <p className="text-[13px] text-muted m-0">{nom}</p>
      <Field label="Facture">
        <p className="m-0 text-[14px] font-semibold tabular-nums">{facture.numero} · {facture.total}</p>
      </Field>
    </>
  );
}

export function AnnulerFacture({ chambreId, nom, facture }: { chambreId: string; nom: string; facture: Facture }) {
  return (
    <div className="inline-block text-left">
      <Modal
        title="Annuler la facture"
        trigger={(ouvrir) => (
          <button type="button" onClick={ouvrir} className={DECLENCHEUR}>
            <Ban size={14} aria-hidden /> Annuler
          </button>
        )}
      >
        {(fermer) => (
          <form action={annulerFacture}>
            <input type="hidden" name="chambreId" value={chambreId} />
            <input type="hidden" name="factureId" value={facture.id} />
            <ModalBody>
              <Entete nom={nom} facture={facture} />
              <Field label="Motif">
                <input name="motif" required maxLength={200} className={INPUT} />
              </Field>
              <label className="flex items-start gap-2.5 text-[13.5px] cursor-pointer">
                <input type="checkbox" name="refaire" value="1" className="mt-0.5 w-4 h-4 accent-[var(--accent)] cursor-pointer" />
                Émettre une nouvelle facture avec l’offre et l’équipe actuelles
              </label>
            </ModalBody>
            <ModalFooter>
              <CancelButton onClick={fermer} />
              <SubmitButton variant="danger" pendingLabel="Annulation…">
                <Ban size={14} aria-hidden /> Annuler la facture
              </SubmitButton>
            </ModalFooter>
          </form>
        )}
      </Modal>
    </div>
  );
}

export function EmettreAvoir({ chambreId, nom, facture, reste }: { chambreId: string; nom: string; facture: Facture; reste: number }) {
  return (
    <div className="inline-block text-left">
      <Modal
        title="Faire un avoir"
        trigger={(ouvrir) => (
          <button type="button" onClick={ouvrir} className={DECLENCHEUR}>
            <ReceiptText size={14} aria-hidden /> Avoir
          </button>
        )}
      >
        {(fermer) => (
          <form action={emettreAvoir}>
            <input type="hidden" name="chambreId" value={chambreId} />
            <input type="hidden" name="factureId" value={facture.id} />
            <ModalBody>
              <Entete nom={nom} facture={facture} />
              <div className="grid gap-3.5 md:grid-cols-[160px_minmax(0,1fr)]">
                <Field label="Montant TTC ($)">
                  <input name="montant" inputMode="decimal" required defaultValue={String(reste).replace(".", ",")} className={`${INPUT} text-right tabular-nums`} />
                </Field>
                <Field label="Motif">
                  <input name="motif" required maxLength={200} className={INPUT} />
                </Field>
              </div>
            </ModalBody>
            <ModalFooter>
              <CancelButton onClick={fermer} />
              <SubmitButton pendingLabel="Émission…">
                <ReceiptText size={14} aria-hidden /> Émettre l’avoir
              </SubmitButton>
            </ModalFooter>
          </form>
        )}
      </Modal>
    </div>
  );
}
