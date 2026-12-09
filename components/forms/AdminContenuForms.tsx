"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, FileUp, LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/Modal";
import {
  JetonsEnvoyes,
  pourcentage,
  useEnvois,
  type Envoi,
} from "@/components/EnvoisSuivis";
import { PLAFOND_FICHIER_MO } from "@/lib/plafonds";
import { INPUT } from "@/components/champ-style";
import { CancelButton, ChampPhoto, Field, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { Card } from "@/components/ui";

import { deleteOffer, enregistrerOffre } from "@/lib/actions/contenu/offres";
import { deleteResource, enregistrerRessource } from "@/lib/actions/contenu/ressources";

import { CouvertureRessource } from "@/components/forms/CouvertureRessource";
import { OFFRE_CANCHAM } from "@/lib/offres";
import type { Offer } from "@/lib/types";

const BTN_ICONE =
  "w-9 h-9 rounded-[var(--radius-s)] border border-line bg-surface flex items-center justify-center cursor-pointer text-muted";

export function OffreButton({
  offre,
  membres,
}: {
  offre?: Offer;
  membres: { id: string; nom: string }[];
}) {
  return (
    <Modal
      title={offre ? "Modifier l’offre" : "Nouvelle offre de membre"}
      trigger={(ouvrir) =>
        offre ? (
          <button
            type="button"
            onClick={ouvrir}
            aria-label={`Modifier « ${offre.titre} »`}
            title="Modifier"
            className={`${BTN_ICONE} hover:text-ink hover:border-faint`}
          >
            <Pencil size={15} />
          </button>
        ) : (
          <button
            type="button"
            onClick={ouvrir}
            className="btn-action btn-action-sm"
          >
            <Plus size={15} /> Nouvelle offre
          </button>
        )
      }
    >
      {(fermer) => (
        <form action={enregistrerOffre}>
          {offre ? (
            <input type="hidden" name="offerId" value={offre.id} />
          ) : null}
          <ModalBody>
            <ChampPhoto
              name="image"
              retirer="retirerImage"
              apercu={offre?.image}
              aide="Sans photo, la carte reprend la couverture de l’entreprise."
            />
            <Field label="Qui propose l’offre">
              <select
                name="memberId"
                required
                defaultValue={offre ? (offre.membreId ?? OFFRE_CANCHAM) : ""}
                className={INPUT}
              >
                <option value="" disabled>
                  Choisir…
                </option>
                <option value={OFFRE_CANCHAM}>La Chambre</option>
                <optgroup label="Membres">
                  {membres.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nom}
                    </option>
                  ))}
                </optgroup>
              </select>
            </Field>
            <Field label="Titre">
              <input
                name="titre"
                required
                defaultValue={offre?.titre}
                placeholder="Ex. -15 % sur l’audit énergétique"
                className={INPUT}
              />
            </Field>
            <Field label="Prix">
              <input
                name="prix"
                maxLength={60}
                defaultValue={offre?.prix ?? ""}
                placeholder="Ex. 150 000 Ar, 75 $, Gratuit"
                className={INPUT}
              />
            </Field>
            <Field
              label="Description"
              hint="Conditions, durée, comment en profiter."
            >
              <textarea
                name="desc"
                required
                rows={4}
                defaultValue={offre?.desc}
                className={INPUT}
              />
            </Field>
            <Field
              label="Lien « En profiter »"
              hint="Page de commande, formulaire, offre détaillée. Sans lien, le membre écrit au contact de l’entreprise."
            >
              <input
                name="lien"
                type="text"
                inputMode="url"
                autoComplete="url"
                defaultValue={offre?.lien ?? ""}
                placeholder="exemple.com/offre"
                className={INPUT}
              />
            </Field>
            <input type="hidden" name="emplacement" value="partout" />
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Enregistrement…">
              <Check size={14} /> {offre ? "Enregistrer" : "Publier l’offre"}
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

export function SupprimerOffreButton({
  offerId,
  titre,
}: {
  offerId: string;
  titre: string;
}) {
  return (
    <Modal
      title="Retirer l’offre"
      trigger={(ouvrir) => (
        <button
          type="button"
          onClick={ouvrir}
          aria-label={`Retirer « ${titre} »`}
          title="Retirer"
          className={`${BTN_ICONE} hover:text-accent hover:border-accent`}
        >
          <Trash2 size={15} />
        </button>
      )}
    >
      {(fermer) => (
        <form action={deleteOffer}>
          <input type="hidden" name="offerId" value={offerId} />
          <ModalBody>
            <p className="m-0 text-[13.6px] text-muted">
              « <b className="text-ink">{titre}</b> » ne sera plus proposée aux
              membres.
            </p>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton variant="danger" pendingLabel="Retrait…">
              <Trash2 size={14} /> Retirer
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

const PLAFOND_MO = PLAFOND_FICHIER_MO;

export interface RessourceEditee {
  id: string;
  titre: string;
  description: string | null;
  cat: string;
  type: "gratuit" | "payant";
  prix: number;
  fmt: "pdf" | "docx" | "video" | "image" | "page";
  taille: string;
  pret: boolean;
  pages: number | null;
  cover: string | null;
  dossierId: string | null;
}

export function FormulaireRessource({
  ressource,
  dossiers,
  dossierParDefaut,
}: {
  ressource?: RessourceEditee;
  dossiers: {
    id: string;
    nom: string;
    profondeur: number;
    restreint?: boolean;
  }[];
  dossierParDefaut?: string;
}) {
  const [payant, setPayant] = useState(ressource?.type === "payant");
  const [fichier, setFichier] = useState<File | null>(null);
  const trop = fichier ? fichier.size > PLAFOND_MO * 1024 * 1024 : false;
  const aEnvoyer = useMemo(
    () => (fichier && !trop ? [fichier] : []),
    [fichier, trop],
  );
  const { etats, jetons } = useEnvois(aEnvoyer);
  const envoi = etats[0];

  return (
    <form
      action={enregistrerRessource}
      className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px] items-start"
    >
      {ressource ? (
        <input type="hidden" name="resourceId" value={ressource.id} />
      ) : null}

      <Card className="p-6 flex flex-col gap-4 min-w-0">
        <Field label="Titre">
          <input
            name="titre"
            required
            defaultValue={ressource?.titre}
            placeholder="Ex. Guide pratique — Exporter vers le Québec"
            className={INPUT}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Catégorie">
            <select
              name="cat"
              defaultValue={ressource?.cat ?? "Guide"}
              className={INPUT}
            >
              {["Guide", "Modèle", "Formation", "Rapport"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Accès">
            <select
              name="type"
              value={payant ? "payant" : "gratuit"}
              onChange={(e) => setPayant(e.target.value === "payant")}
              className={INPUT}
            >
              <option value="gratuit">Inclus dans l’adhésion</option>
              <option value="payant">Payant</option>
            </select>
          </Field>
        </div>
        <Field
          label="Description"
          hint="Facultatif. Ce qu’elle contient et à qui elle sert : la carte en montre les premières lignes."
        >
          <textarea
            name="description"
            rows={3}
            maxLength={600}
            defaultValue={ressource?.description ?? ""}
            placeholder="Ex. Les étapes pour exporter vers le Québec : normes, documents, interlocuteurs."
            className={INPUT}
          />
        </Field>
        <Field
          label="Dossier"
          hint="Où la ranger dans la bibliothèque. Vide, elle reste à la racine. Dans un dossier réservé, seules ses entreprises la voient."
        >
          <select
            name="dossier"
            defaultValue={ressource?.dossierId ?? dossierParDefaut ?? ""}
            className={INPUT}
          >
            <option value="">Racine de la bibliothèque</option>
            {dossiers.map((d) => (
              <option key={d.id} value={d.id}>
                {`${"\u00a0\u00a0".repeat(d.profondeur)}${d.profondeur ? "└ " : ""}${d.nom}${d.restreint ? " — accès réservé" : ""}`}
              </option>
            ))}
          </select>
        </Field>
        {payant ? (
          <Field
            label="Prix ($ CAD)"
            hint="Le paiement en ligne n’est pas branché : les membres envoient une demande d’achat, visible au tableau de bord."
          >
            <input
              type="number"
              name="prix"
              min={1}
              required
              defaultValue={ressource?.prix || 50000}
              className={INPUT}
            />
          </Field>
        ) : null}
      </Card>

      <div className="flex flex-col gap-4 lg:sticky lg:top-[88px]">
        <Card className="p-6 flex flex-col gap-3">
          <span className="text-[12.3px] font-semibold text-muted">
            Fichier
          </span>
          {ressource ? (
            <p
              className={`m-0 text-[13px] ${ressource.pret ? "text-success-strong" : "text-accent font-semibold"}`}
            >
              {ressource.pret
                ? `Fichier actuel : ${ressource.fmt === "video" ? "vidéo" : ressource.fmt === "image" ? "photo" : `${ressource.fmt.toUpperCase()}, ${ressource.pages} page${(ressource.pages ?? 0) > 1 ? "s" : ""}`} · ${ressource.taille}`
                : "Aucun fichier lisible : les membres ne peuvent pas l’ouvrir."}
            </p>
          ) : null}
          <label
            className={`flex flex-col items-center justify-center gap-2 text-center rounded-[var(--radius-m)] border-2 border-dashed px-4 py-7 cursor-pointer ${
              trop
                ? "border-accent bg-accent-soft"
                : "border-line bg-surface-2 hover:border-faint"
            }`}
          >
            <FileUp size={24} className="text-muted" />
            <span className="text-[13px] font-semibold text-ink">
              {fichier
                ? fichier.name
                : ressource
                  ? "Remplacer le fichier"
                  : "Choisir le fichier"}
            </span>
            <span
              className={`text-[11.8px] ${trop ? "text-accent font-semibold" : "text-faint"}`}
            >
              {trop
                ? `Trop lourd : ${PLAFOND_MO} Mo au plus.`
                : `PDF, DOCX, vidéo MP4 ou photo · ${PLAFOND_MO} Mo au plus`}
            </span>
            <input
              type="file"
              name={jetons ? undefined : "fichier"}
              accept="application/pdf,.docx,video/mp4,image/jpeg,image/png,image/webp"
              required={!ressource}
              className="sr-only"
              onChange={(e) => setFichier(e.target.files?.[0] ?? null)}
            />
            {envoi ? <BarreEnvoi envoi={envoi} /> : null}
          </label>
          <JetonsEnvoyes name="fichier" jetons={jetons} />
          <p className="m-0 text-[11.8px] text-faint">
            Les documents sont convertis en pages images pour la lecture
            protégée : comptez quelques secondes, un peu plus pour un DOCX.
          </p>
          <CouvertureRessource fichier={fichier} actuelle={ressource?.cover} />
        </Card>

        <SubmitButton
          pendingLabel="Préparation du fichier…"
          className="w-full"
          disabled={trop}
        >
          <Check size={15} />{" "}
          {ressource ? "Enregistrer les modifications" : "Ajouter la ressource"}
        </SubmitButton>
      </div>
    </form>
  );
}

function BarreEnvoi({ envoi }: { envoi: Envoi }) {
  const pct = pourcentage(envoi);
  return (
    <span
      role="status"
      aria-live="polite"
      className="mt-1 block w-full max-w-[260px]"
    >
      <span className="flex items-center justify-between text-[12px] font-semibold">
        <span
          className={
            envoi.erreur
              ? "text-accent"
              : envoi.termine
                ? "text-success-strong"
                : "text-muted"
          }
        >
          {envoi.erreur
            ? "Envoi interrompu — il repartira à l’enregistrement"
            : envoi.termine
              ? "Fichier prêt"
              : "Envoi…"}
        </span>
        {envoi.erreur ? null : (
          <span className="tabular-nums text-ink">{pct} %</span>
        )}
      </span>
      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-line">
        <span
          className={`block h-full rounded-full transition-[width] duration-200 ${envoi.termine ? "bg-success" : "bg-accent"}`}
          style={{ width: `${pct}%` }}
        />
      </span>
    </span>
  );
}

export function SupprimerRessourceButton({
  resourceId,
  titre,
}: {
  resourceId: string;
  titre: string;
}) {
  const [enCours, demarrer] = useTransition();
  return (
    <Modal
      title="Retirer la ressource"
      trigger={(ouvrir) => (
        <button
          type="button"
          onClick={ouvrir}
          aria-label={`Retirer « ${titre} »`}
          title="Retirer"
          className={`${BTN_ICONE} hover:text-accent hover:border-accent`}
        >
          <Trash2 size={15} />
        </button>
      )}
    >
      {(fermer) => (
        <>
          <ModalBody>
            <p className="m-0 text-[13.6px] text-muted">
              « <b className="text-ink">{titre}</b> » sera retirée de la
              bibliothèque, fichier et commentaires compris.
            </p>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <button
              type="button"
              disabled={enCours}
              onClick={() =>
                demarrer(async () => {
                  const donnees = new FormData();
                  donnees.set("resourceId", resourceId);
                  await deleteResource(donnees);
                })
              }
              className="inline-flex cursor-pointer items-center gap-[7px] whitespace-nowrap rounded-[var(--radius-s)] border border-transparent bg-bad px-[15px] py-[9px] text-[13.4px] font-semibold text-white transition-colors hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
            >
              {enCours ? (
                <>
                  <LoaderCircle
                    size={14}
                    className="animate-spin"
                    aria-hidden
                  />{" "}
                  Retrait…
                </>
              ) : (
                <>
                  <Trash2 size={14} /> Retirer
                </>
              )}
            </button>
          </ModalFooter>
        </>
      )}
    </Modal>
  );
}
