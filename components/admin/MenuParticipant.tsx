"use client";

import { useState, type ReactNode } from "react";
import { Mail, MoreVertical, QrCode, Ticket, Trash2 } from "lucide-react";
import { CodeAccueil } from "@/components/CodeAccueil";
import { CancelButton, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { Modal } from "@/components/Modal";
import { changerBillet, renvoyerBillet, retirerParticipant } from "@/lib/actions/evenements/participants";

type Fenetre = "menu" | "qr" | "envoi" | "billet" | "retirer" | null;

export function MenuParticipant({
  attendeeId,
  eventId,
  nom,
  email,
  billetId,
  billets,
  qr,
  retour,
}: {
  attendeeId: string;
  eventId: string;
  nom: string;
  /** Vide si la personne n'a pas donné d'adresse */
  email: string | null;
  billetId: string | null;
  /** Billets proposés à cette personne (membres ou public) */
  billets: { id: string; nom: string }[];
  /** Absent pour une arrivée directe, sans QR code */
  qr: {
    code: string;
    taille: number;
    modules: string;
    billet: { titre: string; quand: string; lieu: string; participant: string };
  } | null;
  retour: string;
}) {
  const [fenetre, setFenetre] = useState<Fenetre>(null);
  // Une fenêtre qui se ferme en laissant la place à une autre ne doit pas fermer la suivante
  const fermeture = (f: Fenetre) => () => setFenetre((actuelle) => (actuelle === f ? null : actuelle));
  // La fenêtre se ferme quand l'action est faite ; la confirmation s'affiche sur la page
  const envoyer = (action: (fd: FormData) => Promise<void>) => async (fd: FormData) => {
    setFenetre(null);
    await action(fd);
  };
  const champs = (
    <>
      <input type="hidden" name="attendeeId" value={attendeeId} />
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="retour" value={retour} />
    </>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setFenetre("menu")}
        aria-label={`Actions sur ${nom}`}
        title="Actions"
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-s)] border border-transparent bg-transparent text-muted hover:border-line hover:text-ink"
      >
        <MoreVertical size={17} />
      </button>

      <Modal title={nom} ouvert={fenetre === "menu"} onFermer={fermeture("menu")}>
        {() => (
          <ModalBody>
            <div className="grid gap-2">
              {qr ? (
                <Choix icone={<QrCode size={16} />} onClick={() => setFenetre("qr")}>
                  Voir le QR code
                </Choix>
              ) : null}
              {qr && email ? (
                <Choix icone={<Mail size={16} />} onClick={() => setFenetre("envoi")}>
                  Renvoyer le QR code par e-mail
                </Choix>
              ) : null}
              {billets.length > 1 || (billets.length === 1 && billets[0].id !== billetId) ? (
                <Choix icone={<Ticket size={16} />} onClick={() => setFenetre("billet")}>
                  Modifier le billet
                </Choix>
              ) : null}
              <Choix icone={<Trash2 size={16} />} onClick={() => setFenetre("retirer")}>
                Retirer de la liste
              </Choix>
            </div>
          </ModalBody>
        )}
      </Modal>

      <Modal title={`QR code de ${nom}`} ouvert={fenetre === "qr"} onFermer={fermeture("qr")}>
        {() =>
          qr ? (
            <ModalBody>
              <CodeAccueil {...qr} />
            </ModalBody>
          ) : null
        }
      </Modal>

      <Modal title="Renvoyer le QR code" ouvert={fenetre === "envoi"} onFermer={fermeture("envoi")}>
        {() => (
          <form action={envoyer(renvoyerBillet)}>
            {champs}
            <ModalBody>
              <p className="m-0 text-[13.6px] text-muted">
                Envoyer son QR code à <b className="text-ink">{email}</b> ?
              </p>
            </ModalBody>
            <ModalFooter>
              <CancelButton onClick={fermeture("envoi")} />
              <SubmitButton pendingLabel="Envoi…">
                <Mail size={14} /> Envoyer
              </SubmitButton>
            </ModalFooter>
          </form>
        )}
      </Modal>

      <Modal title={`Billet de ${nom}`} ouvert={fenetre === "billet"} onFermer={fermeture("billet")}>
        {() => (
          <form action={envoyer(changerBillet)}>
            {champs}
            <ModalBody>
              <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
                <legend className="sr-only">Billet</legend>
                {billets.map((b) => (
                  <label
                    key={b.id}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-s)] border border-line px-3.5 py-2.5 text-[13.5px] font-semibold text-ink has-[:checked]:border-accent"
                  >
                    <input type="radio" name="billet" value={b.id} defaultChecked={b.id === billetId} required className="size-4 accent-[var(--accent)]" />
                    {b.nom}
                  </label>
                ))}
              </fieldset>
              <p className="m-0 text-[12.5px] text-muted">Le montant enregistré ne change pas.</p>
            </ModalBody>
            <ModalFooter>
              <CancelButton onClick={fermeture("billet")} />
              <SubmitButton pendingLabel="Enregistrement…">Enregistrer</SubmitButton>
            </ModalFooter>
          </form>
        )}
      </Modal>

      <Modal title="Retirer de la liste" ouvert={fenetre === "retirer"} onFermer={fermeture("retirer")}>
        {() => (
          <form action={envoyer(retirerParticipant)}>
            {champs}
            <ModalBody>
              <p className="m-0 text-[13.6px] text-muted">
                Retirer <b className="text-ink">{nom}</b> de la liste d’accueil ? Une inscription faite
                depuis l’espace membre reste enregistrée côté membre.
              </p>
            </ModalBody>
            <ModalFooter>
              <CancelButton onClick={fermeture("retirer")} />
              <SubmitButton variant="danger" pendingLabel="Retrait…">
                <Trash2 size={14} /> Retirer
              </SubmitButton>
            </ModalFooter>
          </form>
        )}
      </Modal>
    </>
  );
}

function Choix({ icone, onClick, children }: { icone: ReactNode; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius-s)] border border-line bg-surface px-3.5 py-3 text-left text-[13.5px] font-semibold text-ink hover:border-faint hover:bg-surface-2 [&>svg]:shrink-0 [&>svg]:text-muted"
    >
      {icone}
      {children}
    </button>
  );
}
