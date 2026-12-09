"use client";

import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { OptionsSecteurs } from "@/components/OptionsSecteurs";
import { PAYS } from "@/lib/accueil";
import { useId, useState, type KeyboardEvent } from "react";
import { Modal } from "@/components/Modal";
import { INPUT } from "@/components/champ-style";
import { CancelButton, Field, ModalBody, ModalFooter, SubmitButton } from "@/components/form-bits";
import { updateMemberProfile, ajouterBesoin } from "@/lib/actions/membres/profil";
import { BESOINS_PAR_FICHE } from "@/lib/membership";
import { BTN_LINE, ChampImage } from "@/components/forms/membre/commun";

export function EditProfileButton({
  memberId,
  nom,
  independant = false,
  ville,
  pays = null,
  motivation = null,
  activite,
  desc,
  besoins,
  interets,
  secteur,
  siteweb = null,
  cover = null,
  logo = null,
  retour = "/membre/profil",
}: {
  memberId: string;
  nom: string;
  independant?: boolean;
  ville: string;
  pays?: string | null;
  motivation?: string | null;
  secteur: string;
  activite: string;
  desc: string;
  besoins?: string;
  interets?: string;
  siteweb?: string | null;
  cover?: string | null;
  logo?: string | null;
  retour?: string;
}) {
  const titre = retour.startsWith("/admin")
    ? "Modifier la fiche"
    : "Modifier ma fiche";
  return (
    <Modal
      wide
      title={titre}
      trigger={(ouvrir) => (
        <button
          onClick={ouvrir}
          className={`${BTN_LINE} text-[12.4px] px-[11px] py-1.5`}
        >
          <Pencil size={13} /> {titre}
        </button>
      )}
    >
      {(fermer) => (
        <form action={updateMemberProfile}>
          <input type="hidden" name="memberId" value={memberId} />
          <input type="hidden" name="retour" value={retour} />
          <ModalBody>
            <Field
              label={independant ? "Nom affiché" : "Nom de l’entreprise"}
              hint="Tel qu’il apparaît dans l’annuaire et sur vos prochaines factures."
            >
              <input
                type="text"
                name="nom"
                required
                maxLength={120}
                defaultValue={nom}
                autoComplete="organization"
                className={INPUT}
              />
            </Field>
            <div className="grid gap-3.5 md:grid-cols-3">
              <Field label="Secteur d’activité">
                <select name="secteur" defaultValue={secteur} className={INPUT}>
                  <OptionsSecteurs actuel={secteur} />
                </select>
              </Field>
              <Field label="Ville">
                <input
                  type="text"
                  name="ville"
                  required
                  maxLength={80}
                  defaultValue={ville}
                  autoComplete="address-level2"
                  className={INPUT}
                />
              </Field>
              <Field label="Pays">
                <select
                  name="pays"
                  defaultValue={pays ?? "Madagascar"}
                  className={INPUT}
                >
                  {PAYS.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                  {pays && !(PAYS as readonly string[]).includes(pays) ? (
                    <option value={pays}>{pays}</option>
                  ) : null}
                </select>
              </Field>
            </div>
            <Field
              label="Site web"
              hint="Facultatif."
            >
              <input
                type="text"
                name="siteweb"
                inputMode="url"
                autoComplete="url"
                defaultValue={siteweb ?? ""}
                placeholder="www.monentreprise.com"
                className={INPUT}
              />
            </Field>
            <Field label="Activité (description courte)">
              <input
                type="text"
                name="activite"
                defaultValue={activite}
                className={INPUT}
              />
            </Field>
            <Field label="Description détaillée">
              <textarea
                name="desc"
                rows={4}
                defaultValue={desc}
                className={INPUT}
              />
            </Field>
            <ChampBesoins
              initial={[besoins, interets].filter(Boolean).join("\n")}
            />
            <Field
              label="Motivation à rejoindre la Chambre"
              hint="Ce que vous attendez de la chambre. L’équipe la lit en examinant votre adhésion."
            >
              <textarea
                name="motivation"
                rows={3}
                maxLength={1000}
                defaultValue={motivation ?? ""}
                className={INPUT}
              />
            </Field>
            <div className="grid gap-3.5 md:grid-cols-2">
              <ChampImage
                name="cover"
                label="Photo de couverture"
                hint="Le bandeau en tête de votre fiche. Format paysage."
                apercu={cover}
                ratio="aspect-[16/6]"
              />
              <ChampImage
                name="logo"
                label="Logo"
                hint="Sur fond transparent de préférence (PNG)."
                apercu={logo}
                ratio="aspect-[16/6]"
                contain
              />
            </div>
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

function ChampBesoins({ initial }: { initial: string }) {
  const titre = useId();
  const [lignes, setLignes] = useState(() => {
    const saisies = initial
      .split("\n")
      .map((t) => t.trim())
      .filter(Boolean);
    return (saisies.length ? saisies : [""]).map((texte, id) => ({
      id,
      texte,
    }));
  });
  const [nouvelle, setNouvelle] = useState<number | null>(null);

  const champ = (id: number) => `${titre}-${id}`;
  const prochain = () => Math.max(-1, ...lignes.map((l) => l.id)) + 1;
  const plein = lignes.length >= BESOINS_PAR_FICHE;

  const ajouter = () => {
    const vide = lignes.find((l) => !l.texte.trim());
    if (vide) {
      document.getElementById(champ(vide.id))?.focus();
      return;
    }
    if (plein) return;
    const id = prochain();
    setLignes([...lignes, { id, texte: "" }]);
    setNouvelle(id);
  };

  const retirer = (id: number) => {
    const reste = lignes.filter((l) => l.id !== id);
    setLignes(reste.length ? reste : [{ id: prochain(), texte: "" }]);
  };

  const ecrire = (id: number, valeur: string) => {
    const [premiere, ...suite] = valeur.split(/\r?\n/);
    let suivant = prochain();
    setLignes(
      lignes.flatMap((l) =>
        l.id !== id
          ? [l]
          : [
              { id, texte: premiere },
              ...suite
                .filter((t) => t.trim())
                .map((texte) => ({ id: suivant++, texte })),
            ],
      ),
    );
  };

  const touche = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    ajouter();
  };

  return (
    <div role="group" aria-labelledby={titre}>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span id={titre} className="text-[12.3px] font-semibold text-muted">
          Besoins actuels
        </span>
        <button
          type="button"
          onClick={ajouter}
          disabled={plein}
          className={`${BTN_LINE} text-[12.4px] px-[11px] py-1.5 disabled:cursor-not-allowed disabled:opacity-50`}
        >
          <Plus size={14} /> Ajouter
        </button>
      </div>
      <input
        type="hidden"
        name="besoins"
        value={lignes
          .map((l) => l.texte.trim())
          .filter(Boolean)
          .join("\n")}
      />
      <div className="flex flex-col gap-2">
        {lignes.map((l, i) => (
          <div key={l.id} className="flex items-start gap-2">
            <div className="grid min-w-0 flex-1">
              <div
                aria-hidden
                className={`${INPUT} invisible whitespace-pre-wrap break-words [grid-area:1/1]`}
              >
                {`${l.texte} `}
              </div>
              <textarea
                id={champ(l.id)}
                rows={1}
                value={l.texte}
                onChange={(e) => ecrire(l.id, e.target.value)}
                onKeyDown={touche}
                autoFocus={l.id === nouvelle}
                aria-label={`Besoin ${i + 1}`}
                placeholder="Ex. Un distributeur bio établi au Québec"
                className={`${INPUT} resize-none overflow-hidden [grid-area:1/1]`}
              />
            </div>
            <button
              type="button"
              onClick={() => retirer(l.id)}
              aria-label={`Retirer le besoin ${i + 1}`}
              title="Retirer"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-s)] border border-line bg-transparent text-muted hover:bg-surface-2 hover:text-bad"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
      <span className="mt-1 block text-[11.5px] text-faint">
        Ce que vous recherchez : partenaires, distributeurs, financement… Chaque
        besoin devient un tiret sur votre fiche.
        {plein ? ` ${BESOINS_PAR_FICHE} besoins au plus.` : null}
      </span>
    </div>
  );
}

export function AjouterBesoinButton({
  memberId,
  retour = "/membre/profil",
}: {
  memberId: string;
  retour?: string;
}) {
  return (
    <Modal
      title="Ajouter un besoin"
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
        <form action={ajouterBesoin}>
          <input type="hidden" name="memberId" value={memberId} />
          <input type="hidden" name="retour" value={retour} />
          <ModalBody>
            <Field
              label="Ce que vous recherchez"
              hint="Une phrase : elle devient un tiret sous « Recherche actuellement »."
            >
              <input
                type="text"
                name="besoin"
                required
                maxLength={200}
                autoFocus
                placeholder="Ex. Un distributeur bio établi au Québec"
                className={INPUT}
              />
            </Field>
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
