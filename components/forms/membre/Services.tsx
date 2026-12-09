"use client";

import { Check, ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Modal } from "@/components/Modal";
import { INPUT } from "@/components/champ-style";
import { CancelButton, Field, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { ajouterService, modifierService, supprimerService } from "@/lib/actions/membres/services";
import { PHOTOS_PAR_PRODUIT } from "@/lib/membership";
import type { Produit } from "@/lib/types";
import { EntreeFichier } from "@/components/EnvoisSuivis";
import { BTN_LINE } from "@/components/forms/membre/commun";

function ChampGalerie({ actuelles }: { actuelles: string[] }) {
  const [retirees, setRetirees] = useState<Set<string>>(new Set());
  const [ajoutees, setAjoutees] = useState(0);

  const restantes = actuelles.length - retirees.size;
  const place = Math.max(0, PHOTOS_PAR_PRODUIT - restantes);

  const basculer = (url: string) =>
    setRetirees((avant) => {
      const apres = new Set(avant);
      if (apres.has(url)) apres.delete(url);
      else apres.add(url);
      return apres;
    });

  return (
    <Field
      label={`Photos (${restantes}/${PHOTOS_PAR_PRODUIT})`}
      hint={
        actuelles.length
          ? "Cliquez sur une photo pour la retirer. La première sert de vignette."
          : undefined
      }
    >
      <div className="flex flex-col gap-2">
        {actuelles.length ? (
          <div className="grid grid-cols-3 gap-1.5">
            {actuelles.map((url, n) => {
              const retiree = retirees.has(url);
              return (
                <button
                  key={url}
                  type="button"
                  onClick={() => basculer(url)}
                  aria-pressed={retiree}
                  aria-label={
                    retiree
                      ? `Garder la photo ${n + 1}`
                      : `Retirer la photo ${n + 1}`
                  }
                  className="relative aspect-square rounded-md overflow-hidden border border-line cursor-pointer p-0 bg-surface-2"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt=""
                    className={`w-full h-full object-cover transition-opacity ${
                      retiree ? "opacity-25 grayscale" : ""
                    }`}
                  />
                  {retiree ? (
                    <>
                      <span className="absolute inset-0 flex items-center justify-center text-bad">
                        <X size={22} strokeWidth={3} />
                      </span>
                      <input type="hidden" name="retirer" value={url} />
                    </>
                  ) : null}
                  {n === 0 && !retiree ? (
                    <span className="absolute bottom-0.5 left-0.5 text-[9px] font-bold uppercase tracking-wide bg-[#0f1d2c]/70 text-white rounded px-1">
                      Vignette
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="aspect-[4/3] rounded-[var(--radius-s)] border border-dashed border-line bg-surface-2 flex items-center justify-center text-[11.5px] text-faint">
            Aucune photo
          </div>
        )}

        {place > 0 ? (
          <label
            className={`${BTN_LINE} text-[12.2px] px-[11px] py-1.5 justify-center`}
          >
            <ImagePlus size={14} />
            {ajoutees
              ? `${ajoutees} photo${ajoutees > 1 ? "s" : ""} choisie${ajoutees > 1 ? "s" : ""}`
              : "Ajouter des photos"}
            <EntreeFichier
              name="photos"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => setAjoutees(e.target.files?.length ?? 0)}
            />
          </label>
        ) : (
          <span className="text-[11.5px] text-faint text-center">
            Galerie complète. Retirez une photo pour en ajouter.
          </span>
        )}

        {ajoutees > place ? (
          <span className="text-[11.5px] text-warn">
            Seules les {place} premières seront gardées.
          </span>
        ) : null}
      </div>
    </Field>
  );
}

function ChampsService({ produit }: { produit?: Produit }) {
  return (
    <>
      <div className="grid gap-3.5 grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_180px]">
        <Field label="Titre">
          <input
            type="text"
            name="label"
            required
            defaultValue={produit?.label}
            placeholder="Ex. Huile essentielle de ravintsara"
            className={INPUT}
          />
        </Field>
        <Field label="Nature">
          <select
            name="type"
            defaultValue={produit?.type ?? "service"}
            className={INPUT}
          >
            <option value="service">Service</option>
            <option value="produit">Produit</option>
          </select>
        </Field>
      </div>
      <Field
        label="Prix indicatif"
        hint="Facultatif. En clair : « 25 000 Ar le flacon », « À partir de 300 $ », « Sur devis »."
      >
        <input
          type="text"
          name="prix"
          defaultValue={produit?.prix ?? ""}
          className={INPUT}
        />
      </Field>
      <Field
        label="Description"
        hint="Ce que l’offre comprend, pour qui, à quelles conditions, délais."
      >
        <textarea
          name="description"
          rows={5}
          defaultValue={produit?.description ?? ""}
          className={INPUT}
        />
      </Field>
      <ChampGalerie actuelles={produit?.photos ?? []} />
    </>
  );
}

export function AjouterServiceButton({
  memberId,
  retour = "/membre/profil",
}: {
  memberId: string;
  retour?: string;
}) {
  return (
    <Modal
      wide
      title="Ajouter une offre"
      trigger={(ouvrir) => (
        <button
          onClick={ouvrir}
          className={`${BTN_LINE} text-[12.4px] px-[11px] py-1.5`}
        >
          <Plus size={14} /> Ajouter
        </button>
      )}
    >
      {(fermer) => (
        <form action={ajouterService}>
          <input type="hidden" name="memberId" value={memberId} />
          <input type="hidden" name="retour" value={retour} />
          <ModalBody>
            <ChampsService />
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

export function ModifierServiceButton({
  produit,
  retour = "/membre/profil",
}: {
  produit: Produit;
  retour?: string;
}) {
  return (
    <Modal
      wide
      title="Modifier l’offre"
      trigger={(ouvrir) => (
        <button
          onClick={ouvrir}
          className={`${BTN_LINE} text-[12.4px] px-[11px] py-1.5`}
        >
          <Pencil size={13} /> Modifier
        </button>
      )}
    >
      {(fermer) => (
        <form action={modifierService}>
          <input type="hidden" name="produitId" value={produit.id} />
          <input type="hidden" name="retour" value={retour} />
          <ModalBody>
            <ChampsService produit={produit} />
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

export function SupprimerServiceButton({
  produitId,
  label,
  retour = "/membre/profil",
}: {
  produitId: string;
  label: string;
  retour?: string;
}) {
  return (
    <Modal
      title="Retirer cette offre"
      trigger={(ouvrir) => (
        <button
          onClick={ouvrir}
          className="inline-flex items-center gap-[7px] rounded-[var(--radius-s)] font-semibold cursor-pointer border border-bad-soft bg-transparent text-bad hover:bg-surface-2 text-[12.4px] px-[11px] py-1.5"
        >
          <Trash2 size={13} /> Retirer
        </button>
      )}
    >
      {(fermer) => (
        <form action={supprimerService}>
          <input type="hidden" name="produitId" value={produitId} />
          <input type="hidden" name="retour" value={retour} />
          <ModalBody>
            <p className="m-0 text-[13.6px] leading-relaxed">
              Retirer <b>{label}</b> du catalogue ? Elle disparaîtra de la fiche
              et de l’annuaire.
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
