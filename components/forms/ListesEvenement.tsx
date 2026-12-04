"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode, type SyntheticEvent } from "react";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { INPUT } from "@/components/champ-style";
import { CancelButton, ChampPhoto, Field, ModalBody, ModalFooter } from "@/components/form-bits";
import { Modal } from "@/components/Modal";
import type { EtapeProgramme, Intervenant } from "@/lib/types";

// Programme et intervenants d'un événement : une ligne par élément, et une fenêtre pour l'ajouter ou le modifier.
// Les champs de chaque fenêtre restent dans le formulaire de l'événement, même fermée : ils partent avec lui,
// dans l'ordre de la liste, sous les mêmes noms qu'avant (etapeTitre, intervenantNom…).

let prochaineCle = 1;

function deplace<T>(l: T[], i: number, sens: -1 | 1): T[] {
  const j = i + sens;
  if (j < 0 || j >= l.length) return l;
  const copie = [...l];
  [copie[i], copie[j]] = [copie[j], copie[i]];
  return copie;
}

// Ajout, modification et annulation : « Annuler » remet la ligne comme avant, ou retire une ligne qu'on venait d'ajouter
function useListe<T extends { cle: number }>(initiales: () => T[]) {
  const [lignes, setLignes] = useState<T[]>(initiales);
  const [edition, setEdition] = useState<{ cle: number; nouvelle: boolean } | null>(null);
  const [erreur, setErreur] = useState("");
  const avant = useRef<{ ligne: T; nouvelle: boolean } | null>(null);

  const ouvrir = (ligne: T, nouvelle = false) => {
    avant.current = { ligne, nouvelle };
    setErreur("");
    setEdition({ cle: ligne.cle, nouvelle });
  };
  return {
    lignes,
    edition,
    erreur,
    setErreur,
    ouvrir,
    ajouter: (ligne: T) => {
      setLignes((ls) => [...ls, ligne]);
      ouvrir(ligne, true);
    },
    maj: (cle: number, champs: Partial<T>) => setLignes((ls) => ls.map((l) => (l.cle === cle ? { ...l, ...champs } : l))),
    fermer: () => {
      avant.current = null;
      setEdition(null);
    },
    annuler: (remettre: (ligne: T) => T = (l) => l) => {
      const a = avant.current;
      avant.current = null;
      setEdition(null);
      if (!a) return;
      setLignes((ls) =>
        a.nouvelle ? ls.filter((l) => l.cle !== a.ligne.cle) : ls.map((l) => (l.cle === a.ligne.cle ? remettre(a.ligne) : l)),
      );
    },
    retirer: (cle: number) => setLignes((ls) => ls.filter((l) => l.cle !== cle)),
    deplacer: (i: number, sens: -1 | 1) => setLignes((ls) => deplace(ls, i, sens)),
  };
}

// Entrée dans un champ (hors zone de texte) : valide la fenêtre au lieu d'envoyer tout le formulaire
const entreeValide = (valider: () => void) => (e: KeyboardEvent) => {
  if (e.key === "Enter" && e.target instanceof HTMLInputElement && e.target.type !== "file") {
    e.preventDefault();
    valider();
  }
};

function BoutonIcone({
  libelle,
  onClick,
  disabled = false,
  danger = false,
  children,
}: {
  libelle: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={libelle}
      title={libelle}
      className={`w-9 h-9 shrink-0 rounded-[var(--radius-s)] border border-line bg-surface flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
        danger ? "text-muted hover:text-accent hover:border-accent" : "text-muted hover:text-ink hover:border-faint"
      }`}
    >
      {children}
    </button>
  );
}

function Actions({
  quoi,
  i,
  total,
  onMonter,
  onDescendre,
  onModifier,
  onRetirer,
}: {
  quoi: string;
  i: number;
  total: number;
  onMonter: () => void;
  onDescendre: () => void;
  onModifier: () => void;
  onRetirer: () => void;
}) {
  return (
    <div className="flex gap-1 shrink-0">
      <BoutonIcone libelle={`Monter ${quoi}`} onClick={onMonter} disabled={i === 0}>
        <ArrowUp size={15} />
      </BoutonIcone>
      <BoutonIcone libelle={`Descendre ${quoi}`} onClick={onDescendre} disabled={i === total - 1}>
        <ArrowDown size={15} />
      </BoutonIcone>
      <BoutonIcone libelle={`Modifier ${quoi}`} onClick={onModifier}>
        <Pencil size={15} />
      </BoutonIcone>
      <BoutonIcone libelle={`Retirer ${quoi}`} onClick={onRetirer} danger>
        <Trash2 size={15} />
      </BoutonIcone>
    </div>
  );
}

function Pied({ nouvelle, onAnnuler, onValider }: { nouvelle: boolean; onAnnuler: () => void; onValider: () => void }) {
  return (
    <ModalFooter>
      <CancelButton onClick={onAnnuler} />
      <button type="button" onClick={onValider} className="btn-action btn-action-sm">
        <Check size={14} /> {nouvelle ? "Ajouter" : "Enregistrer"}
      </button>
    </ModalFooter>
  );
}

const LIGNE = "flex items-center gap-3 rounded-[var(--radius-m)] border border-line bg-surface px-3.5 py-3";

// ---------- Programme ----------

type Etape = EtapeProgramme & { cle: number };
const nouvelleEtape = (e?: EtapeProgramme): Etape => ({
  cle: prochaineCle++,
  heure: e?.heure ?? "",
  titre: e?.titre ?? "",
  detail: e?.detail ?? "",
});

export function EditeurProgramme({ initiales }: { initiales: EtapeProgramme[] }) {
  const l = useListe<Etape>(() => initiales.map(nouvelleEtape));

  const valider = (e: Etape) => {
    if (!e.titre.trim()) return l.setErreur("Donnez un titre à l’étape.");
    l.maj(e.cle, { heure: e.heure.trim(), titre: e.titre.trim(), detail: (e.detail ?? "").trim() });
    l.fermer();
  };

  return (
    <>
      {l.lignes.length ? (
        <ol className="list-none m-0 p-0 flex flex-col gap-2.5">
          {l.lignes.map((e, i) => (
            <li key={e.cle}>
              <div className={LIGNE} hidden={l.edition?.cle === e.cle && l.edition.nouvelle}>
                <span className="w-[72px] shrink-0 text-[13px] font-semibold tabular-nums text-muted">{e.heure || "—"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-ink truncate">{e.titre}</span>
                  {e.detail ? <span className="block text-[12.5px] text-muted truncate">{e.detail}</span> : null}
                </span>
                <Actions
                  quoi="l’étape"
                  i={i}
                  total={l.lignes.length}
                  onMonter={() => l.deplacer(i, -1)}
                  onDescendre={() => l.deplacer(i, 1)}
                  onModifier={() => l.ouvrir(e)}
                  onRetirer={() => l.retirer(e.cle)}
                />
              </div>
              <Modal
                title={l.edition?.cle === e.cle && l.edition.nouvelle ? "Nouvelle étape" : "Modifier l’étape"}
                ouvert={l.edition?.cle === e.cle}
                onFermer={() => l.annuler()}
                garderContenu
                bandeau
              >
                {() => (
                  <div onKeyDown={entreeValide(() => valider(e))}>
                    <ModalBody>
                      <div className="grid gap-4 sm:grid-cols-[140px_minmax(0,1fr)]">
                        <Field label="Heure">
                          <input
                            name="etapeHeure"
                            value={e.heure}
                            onChange={(x) => l.maj(e.cle, { heure: x.target.value })}
                            placeholder="18 h 00"
                            className={INPUT}
                          />
                        </Field>
                        <Field label="Titre de l’étape">
                          <input
                            name="etapeTitre"
                            value={e.titre}
                            onChange={(x) => {
                              l.setErreur("");
                              l.maj(e.cle, { titre: x.target.value });
                            }}
                            placeholder="Ex. Tour de table express"
                            aria-invalid={l.edition?.cle === e.cle && !!l.erreur}
                            className={INPUT}
                          />
                        </Field>
                      </div>
                      {l.edition?.cle === e.cle && l.erreur ? <p className="m-0 text-[12.5px] text-bad">{l.erreur}</p> : null}
                      <Field label="Détail">
                        <input
                          name="etapeDetail"
                          value={e.detail ?? ""}
                          onChange={(x) => l.maj(e.cle, { detail: x.target.value })}
                          placeholder="Facultatif"
                          className={INPUT}
                        />
                      </Field>
                    </ModalBody>
                    <Pied nouvelle={!!l.edition?.nouvelle} onAnnuler={() => l.annuler()} onValider={() => valider(e)} />
                  </div>
                )}
              </Modal>
            </li>
          ))}
        </ol>
      ) : null}
      <button
        type="button"
        onClick={() => l.ajouter(nouvelleEtape())}
        className="self-start btn-contour btn-contour-sm text-ink hover:bg-surface-2"
      >
        <Plus size={14} /> Ajouter une étape
      </button>
    </>
  );
}

// ---------- Intervenants ----------

// photo : le portrait enregistré ; vue : ce que montre la ligne (nouveau portrait choisi, ou rien s'il est retiré) ;
// version : change pour remettre le champ photo à zéro quand on annule
type LigneIntervenant = Intervenant & { cle: number; vue: string | null; version: number };
const nouvelIntervenant = (i?: Intervenant): LigneIntervenant => ({
  cle: prochaineCle++,
  nom: i?.nom ?? "",
  fonction: i?.fonction ?? "",
  entreprise: i?.entreprise ?? "",
  bio: i?.bio ?? "",
  photo: i?.photo ?? null,
  vue: i?.photo ?? null,
  version: 0,
});

const initiales = (nom: string) =>
  nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0]!.toUpperCase())
    .join("");

export function EditeurIntervenants({ initiaux }: { initiaux: Intervenant[] }) {
  const l = useListe<LigneIntervenant>(() => initiaux.map(nouvelIntervenant));

  const valider = (p: LigneIntervenant) => {
    if (!p.nom.trim()) return l.setErreur("Indiquez le nom de l’intervenant.");
    l.maj(p.cle, { nom: p.nom.trim() });
    l.fermer();
  };
  // Le champ photo ne dit rien de lui-même : on suit le fichier choisi et la case « retirer » pour l'aperçu de la ligne
  const suivrePhoto = (p: LigneIntervenant) => (e: SyntheticEvent) => {
    const champ = e.target;
    if (!(champ instanceof HTMLInputElement)) return;
    if (champ.type === "file" && champ.files?.[0]) l.maj(p.cle, { vue: URL.createObjectURL(champ.files[0]) });
    if (champ.type === "checkbox") l.maj(p.cle, { vue: champ.checked ? null : p.photo });
  };

  return (
    <>
      {l.lignes.length ? (
        <ol className="list-none m-0 p-0 flex flex-col gap-2.5">
          {l.lignes.map((p, i) => (
            <li key={p.cle}>
              <input type="hidden" name="intervenantPhotoActuelle" value={p.photo ?? ""} />
              <div className={LIGNE} hidden={l.edition?.cle === p.cle && l.edition.nouvelle}>
                <span className="w-11 h-11 shrink-0 rounded-full overflow-hidden bg-surface-2 border border-line grid place-items-center text-[13px] font-bold text-muted">
                  {p.vue ? (
                    // eslint-disable-next-line @next/next/no-img-element -- aperçu local (fichier choisi) ou portrait enregistré
                    <img src={p.vue} alt="" className="w-full h-full object-cover" />
                  ) : (
                    initiales(p.nom)
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-ink truncate">{p.nom}</span>
                  {p.fonction || p.entreprise ? (
                    <span className="block text-[12.5px] text-muted truncate">{[p.fonction, p.entreprise].filter(Boolean).join(" · ")}</span>
                  ) : null}
                </span>
                <Actions
                  quoi="l’intervenant"
                  i={i}
                  total={l.lignes.length}
                  onMonter={() => l.deplacer(i, -1)}
                  onDescendre={() => l.deplacer(i, 1)}
                  onModifier={() => l.ouvrir(p)}
                  onRetirer={() => l.retirer(p.cle)}
                />
              </div>
              <Modal
                title={l.edition?.cle === p.cle && l.edition.nouvelle ? "Nouvel intervenant" : "Modifier l’intervenant"}
                ouvert={l.edition?.cle === p.cle}
                onFermer={() => l.annuler((avant) => ({ ...avant, version: avant.version + 1 }))}
                garderContenu
                wide
              >
                {() => (
                  <div onKeyDown={entreeValide(() => valider(p))}>
                    <ModalBody>
                      <div onChange={suivrePhoto(p)}>
                        <ChampPhoto
                          key={p.version}
                          name={`intervenantPhoto-${i}`}
                          retirer={`intervenantRetirer-${i}`}
                          apercu={p.photo}
                          libelle="Portrait"
                          aide="De préférence carré."
                          rond
                        />
                      </div>
                      <Field label="Nom">
                        <input
                          name="intervenantNom"
                          value={p.nom}
                          onChange={(x) => {
                            l.setErreur("");
                            l.maj(p.cle, { nom: x.target.value });
                          }}
                          maxLength={120}
                          placeholder="Prénom et nom"
                          aria-invalid={l.edition?.cle === p.cle && !!l.erreur}
                          className={INPUT}
                        />
                      </Field>
                      {l.edition?.cle === p.cle && l.erreur ? <p className="m-0 text-[12.5px] text-bad">{l.erreur}</p> : null}
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Fonction">
                          <input
                            name="intervenantFonction"
                            value={p.fonction ?? ""}
                            onChange={(x) => l.maj(p.cle, { fonction: x.target.value })}
                            maxLength={120}
                            className={INPUT}
                          />
                        </Field>
                        <Field label="Entreprise ou organisme">
                          <input
                            name="intervenantEntreprise"
                            value={p.entreprise ?? ""}
                            onChange={(x) => l.maj(p.cle, { entreprise: x.target.value })}
                            maxLength={120}
                            className={INPUT}
                          />
                        </Field>
                      </div>
                      <Field label="Présentation">
                        <textarea
                          name="intervenantBio"
                          rows={3}
                          value={p.bio ?? ""}
                          onChange={(x) => l.maj(p.cle, { bio: x.target.value })}
                          maxLength={600}
                          placeholder="Facultatif"
                          className={INPUT}
                        />
                      </Field>
                    </ModalBody>
                    <Pied
                      nouvelle={!!l.edition?.nouvelle}
                      onAnnuler={() => l.annuler((avant) => ({ ...avant, version: avant.version + 1 }))}
                      onValider={() => valider(p)}
                    />
                  </div>
                )}
              </Modal>
            </li>
          ))}
        </ol>
      ) : null}
      <button
        type="button"
        onClick={() => l.ajouter(nouvelIntervenant())}
        className="self-start btn-contour btn-contour-sm text-ink hover:bg-surface-2"
      >
        <UserPlus size={14} /> Ajouter un intervenant
      </button>
    </>
  );
}
