"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useTransition, type DragEvent, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Check, GripVertical, LoaderCircle, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useEnvois, type Envoi } from "@/components/EnvoisSuivis";
import { INPUT } from "@/components/champ-style";
import { Field } from "@/components/form-bits";
import { Card } from "@/components/ui";
import { enregistrerPageRessource } from "@/lib/actions/contenu/ressources";
import { PLAFOND_BLOCS, type Bloc, type TypeBloc } from "@/lib/blocs";
import { PLAFOND_FICHIER, PLAFOND_FICHIER_MO } from "@/lib/plafonds";
import { formatVideo } from "@/lib/video-presentation";
import { TexteRiche } from "./TexteRiche";
import { BlocPhoto, BlocTitre, BlocVideo, ChampAuto, ChampCouverture, Commande, Repere } from "@/components/ressources/EditeurBlocs";
import { CATALOGUE, type Edite, MARQUE, NOM, estVide, neuf, versEdite } from "@/components/ressources/editeur-commun";

export interface RessourcePage {
  id: string;
  titre: string;
  description: string | null;
  cat: string;
  type: "gratuit" | "payant";
  prix: number;
  cover: string | null;
  dossierId: string | null;
  blocs: Bloc[];
}

export function EditeurPage({
  ressource,
  dossiers,
  dossierParDefaut,
}: {
  ressource?: RessourcePage;
  dossiers: {
    id: string;
    nom: string;
    profondeur: number;
    restreint?: boolean;
  }[];
  dossierParDefaut?: string;
}) {
  const [blocs, setBlocs] = useState<Edite[]>(() =>
    (ressource?.blocs ?? []).map((b, i) => versEdite(b, `b${i}`)),
  );
  const compteur = useRef(0);
  const [actif, setActif] = useState<string | null>(null);
  const [payant, setPayant] = useState(ressource?.type === "payant");
  const [glisse, setGlisse] = useState<
    { nouveau: TypeBloc } | { cle: string } | "fichier" | null
  >(null);
  const [cible, setCible] = useState<number | null>(null);
  const [saisie, setSaisie] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [modifie, setModifie] = useState(false);
  const [enCours, demarrer] = useTransition();
  const toile = useRef<HTMLDivElement>(null);
  const alerte = useRef<HTMLDivElement>(null);
  const aMontrer = useRef<string | null>(null);

  const locaux = useMemo(
    () => blocs.flatMap((b) => ("local" in b && b.local ? [b.local] : [])),
    [blocs],
  );
  const { etats } = useEnvois(locaux);
  const envoiDe = (fichier?: File): Envoi | null =>
    fichier ? (etats[locaux.indexOf(fichier)] ?? null) : null;
  const enAttente = locaux.some((_, i) => !etats[i]?.jeton);
  const echec = etats.some((e) => e?.erreur);

  const changer = (suite: (avant: Edite[]) => Edite[]) => {
    setBlocs(suite);
    setModifie(true);
  };
  const modifier = (cle: string, partiel: Partial<Edite>) =>
    changer((avant) =>
      avant.map((b) => (b.cle === cle ? ({ ...b, ...partiel } as Edite) : b)),
    );

  const inserer = (bloc: (cle: string) => Edite, rang: number) => {
    if (blocs.length >= PLAFOND_BLOCS) {
      setErreur(`Une page compte ${PLAFOND_BLOCS} blocs au plus.`);
      return;
    }
    const cle = `n${compteur.current++}`;
    changer((avant) => [
      ...avant.slice(0, rang),
      bloc(cle),
      ...avant.slice(rang),
    ]);
    setActif(cle);
    aMontrer.current = cle;
  };

  const deplacer = (cle: string, rang: number) =>
    changer((avant) => {
      const de = avant.findIndex((b) => b.cle === cle);
      const vise = Math.max(0, Math.min(rang, avant.length));
      const vers = vise > de ? vise - 1 : vise;
      if (de < 0 || vers === de) return avant;
      const reste = avant.filter((b) => b.cle !== cle);
      return [...reste.slice(0, vers), avant[de], ...reste.slice(vers)];
    });

  const retirer = (b: Edite) => {
    if (
      !estVide(b) &&
      !window.confirm(`Retirer ce bloc « ${NOM[b.type]} » ?`)
    ) {
      return;
    }
    changer((avant) => avant.filter((x) => x.cle !== b.cle));
  };

  const blocDuFichier = (f: File): ((cle: string) => Edite) | string => {
    if (f.size > PLAFOND_FICHIER) {
      return `« ${f.name} » dépasse ${PLAFOND_FICHIER_MO} Mo.`;
    }
    const apercu = URL.createObjectURL(f);
    if (f.type.startsWith("image/")) {
      return (cle) => ({
        cle,
        type: "photo",
        fichier: "",
        legende: "",
        local: f,
        apercu,
      });
    }
    if (formatVideo(f.name)) {
      return (cle) => ({
        cle,
        type: "video",
        source: "fichier",
        fichier: "",
        url: "",
        local: f,
        apercu,
      });
    }
    return `« ${f.name} » : seules les photos et les vidéos (MP4, WebM, MOV) se déposent dans la page.`;
  };

  const finir = () => {
    setGlisse(null);
    setCible(null);
    setSaisie(null);
  };

  const viser = (e: DragEvent) => {
    const fichiers = e.dataTransfer.types.includes("Files");
    if (!glisse && !fichiers) return;
    e.preventDefault();
    e.dataTransfer.dropEffect =
      glisse && typeof glisse === "object" && "cle" in glisse ? "move" : "copy";
    if (!glisse) setGlisse("fichier");
    const elements = Array.from(
      toile.current?.querySelectorAll<HTMLElement>(":scope > [data-bloc]") ??
        [],
    );
    let rang = elements.length;
    for (let i = 0; i < elements.length; i++) {
      const r = elements[i].getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) {
        rang = i;
        break;
      }
    }
    if (rang !== cible) setCible(rang);
  };

  const deposer = (e: DragEvent) => {
    e.preventDefault();
    const rang = cible ?? blocs.length;
    if (glisse && typeof glisse === "object") {
      if ("nouveau" in glisse) {
        const type = glisse.nouveau;
        inserer((cle) => neuf(type, cle), rang);
      } else {
        deplacer(glisse.cle, rang);
      }
    } else {
      const refus: string[] = [];
      Array.from(e.dataTransfer.files).forEach((f, i) => {
        const bloc = blocDuFichier(f);
        if (typeof bloc === "string") refus.push(bloc);
        else inserer(bloc, rang + i);
      });
      if (refus.length) setErreur(refus.join(" "));
    }
    finir();
  };

  useEffect(() => {
    const retenir = (e: globalThis.DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    };
    window.addEventListener("dragover", retenir);
    window.addEventListener("drop", retenir);
    return () => {
      window.removeEventListener("dragover", retenir);
      window.removeEventListener("drop", retenir);
    };
  }, []);

  useEffect(() => {
    if (!modifie || enCours) return;
    const prevenir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", prevenir);
    return () => window.removeEventListener("beforeunload", prevenir);
  }, [modifie, enCours]);

  useEffect(() => {
    const cle = aMontrer.current;
    if (!cle) return;
    aMontrer.current = null;
    const el = toile.current?.querySelector<HTMLElement>(
      `[data-bloc="${cle}"]`,
    );
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    el?.querySelector<HTMLElement>(
      "textarea, [contenteditable], input[type=url]",
    )?.focus({ preventScroll: true });
  }, [blocs]);

  useEffect(() => {
    if (erreur) alerte.current?.scrollIntoView({ block: "nearest" });
  }, [erreur]);

  const envoyer = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const donnees = new FormData(e.currentTarget);
    donnees.set(
      "contenu",
      JSON.stringify(
        blocs.map((b) => {
          if (b.type === "titre") {
            const { type, texte, niveau, alignement, couleur } = b;
            return { type, texte, niveau, alignement, couleur };
          }
          if (b.type === "texte") return { type: b.type, lignes: b.lignes };
          const fichier = b.local ? (envoiDe(b.local)?.jeton ?? "") : b.fichier;
          return b.type === "photo"
            ? { type: "photo", fichier, legende: b.legende }
            : b.source === "lien"
              ? { type: "video", source: "lien", url: b.url }
              : { type: "video", source: "fichier", fichier };
        }),
      ),
    );
    setErreur(null);
    demarrer(async () => {
      const reponse = await enregistrerPageRessource(donnees);
      if (!reponse?.erreur) return;
      setErreur(reponse.erreur);
      if (reponse.renvoyer) {
        setBlocs((avant) =>
          avant.map((b) =>
            "local" in b && b.local
              ? {
                  ...b,
                  local: new File([b.local], b.local.name, {
                    type: b.local.type,
                  }),
                }
              : b,
          ),
        );
      }
    });
  };

  const tirage =
    glisse && typeof glisse === "object" && "cle" in glisse ? glisse.cle : null;

  return (
    <form
      onSubmit={envoyer}
      onChange={() => setModifie(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
          e.preventDefault();
        }
      }}
      className="grid items-start gap-5 lg:grid-cols-[292px_minmax(0,1fr)]"
    >
      {ressource ? (
        <input type="hidden" name="resourceId" value={ressource.id} />
      ) : null}

      <div className="flex flex-col gap-4 lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto lg:pr-1">
        <Card className="p-4">
          <button
            type="submit"
            disabled={enCours || enAttente}
            className="btn-action w-full disabled:cursor-not-allowed disabled:opacity-60"
          >
            {enCours ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Check size={16} />
            )}
            {enCours
              ? "Enregistrement…"
              : ressource
                ? "Enregistrer la page"
                : "Publier la page"}
          </button>
          <p
            className={`m-0 mt-2 text-center text-[12px] ${echec ? "font-semibold text-accent" : "text-faint"}`}
          >
            {echec
              ? "Un envoi a échoué : relancez-le dans son bloc."
              : enAttente
                ? "Envoi des fichiers en cours…"
                : `${blocs.length} bloc${blocs.length > 1 ? "s" : ""} dans la page`}
          </p>
        </Card>

        <Card className="p-4">
          <h2 className="m-0 text-[12px] font-semibold uppercase tracking-[0.07em] text-faint">
            Blocs
          </h2>
          <p className="m-0 mt-1 text-[12.2px] text-muted">
            Glissez un bloc dans la page, ou cliquez pour l’ajouter à la fin.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {CATALOGUE.map(({ type, nom, Icone }) => (
              <button
                key={type}
                type="button"
                draggable
                onDragStart={(e) => {
                  setGlisse({ nouveau: type });
                  e.dataTransfer.effectAllowed = "copy";
                  e.dataTransfer.setData(MARQUE, type);
                }}
                onDragEnd={finir}
                onClick={() => inserer((cle) => neuf(type, cle), blocs.length)}
                className="flex cursor-grab flex-col items-center gap-1.5 rounded-[var(--radius-m)] border border-line bg-surface-2 px-2 py-3.5 text-[12.6px] font-semibold text-ink hover:border-accent hover:bg-accent-soft hover:text-accent active:cursor-grabbing"
              >
                <Icone size={22} strokeWidth={1.7} />
                {nom}
              </button>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col gap-3.5 p-4">
          <h2 className="m-0 text-[12px] font-semibold uppercase tracking-[0.07em] text-faint">
            Réglages
          </h2>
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
          {payant ? (
            <Field label="Prix ($ CAD)">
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
          <Field
            label="Dossier"
            hint="Vide, elle reste à la racine de la bibliothèque."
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
          <Field
            label="Description"
            hint="Facultatif : la carte en montre les premières lignes."
          >
            <textarea
              name="description"
              rows={3}
              maxLength={600}
              defaultValue={ressource?.description ?? ""}
              className={INPUT}
            />
          </Field>
          <ChampCouverture actuelle={ressource?.cover ?? null} />
        </Card>
      </div>

      <div className="min-w-0">
        {erreur ? (
          <div
            ref={alerte}
            role="alert"
            className="mx-auto mb-3 flex max-w-[860px] items-start gap-2.5 rounded-[var(--radius-m)] border border-accent/30 bg-accent-soft px-4 py-3 text-[13.4px] font-semibold text-accent"
          >
            <TriangleAlert size={17} className="mt-px shrink-0" />
            {erreur}
          </div>
        ) : null}

        <div className="mx-auto max-w-[860px] rounded-[var(--radius-m)] border border-line bg-surface px-4 pb-6 pt-7 shadow-[var(--shadow)] sm:px-9">
          <ChampAuto
            name="titre"
            required
            maxLength={200}
            defaultValue={ressource?.titre ?? ""}
            placeholder="Titre de la ressource"
            aria-label="Titre de la ressource"
            onInput={() => setModifie(true)}
            className="titre text-[30px] leading-tight"
          />

          <div
            ref={toile}
            onDragOver={viser}
            onDrop={deposer}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setCible(null);
                if (glisse === "fichier") setGlisse(null);
              }
            }}
            className="mt-3"
          >
            {blocs.length ? null : (
              <div
                className={`flex flex-col items-center gap-2 rounded-[var(--radius-m)] border-2 border-dashed px-6 py-14 text-center ${
                  glisse
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line text-faint"
                }`}
              >
                <Plus size={26} />
                <span className="text-[14.5px] font-semibold text-ink">
                  La page est vide
                </span>
                <span className="max-w-[40ch] text-[13px] text-muted">
                  Glissez ici un bloc de la colonne de gauche — ou une photo,
                  une vidéo depuis votre ordinateur.
                </span>
              </div>
            )}

            {blocs.map((b, i) => {
              const ici = actif === b.cle;
              return (
                <Fragment key={b.cle}>
                  <Repere visible={Boolean(glisse) && cible === i} />
                  <div
                    data-bloc={b.cle}
                    draggable={saisie === b.cle}
                    onDragStart={(e) => {
                      if (saisie !== b.cle) return;
                      setGlisse({ cle: b.cle });
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData(MARQUE, b.cle);
                    }}
                    onDragEnd={finir}
                    onMouseDownCapture={() => setActif(b.cle)}
                    onFocusCapture={() => setActif(b.cle)}
                    className={`group/bloc relative rounded-[var(--radius-m)] border px-3.5 py-3 transition-colors ${
                      ici
                        ? "border-accent/55 bg-surface"
                        : "border-transparent hover:border-line"
                    } ${tirage === b.cle ? "opacity-40" : ""}`}
                  >
                    <div
                      className={`absolute -top-3.5 right-3 z-10 flex items-center rounded-full border border-line bg-surface pl-0.5 pr-1 shadow-[0_4px_12px_-8px_rgb(15_29_44/0.5)] transition-opacity ${
                        ici
                          ? "opacity-100"
                          : "opacity-0 group-focus-within/bloc:opacity-100 group-hover/bloc:opacity-100"
                      }`}
                    >
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label={`Déplacer le bloc « ${NOM[b.type]} » : glissez, ou flèches haut et bas`}
                        title="Glisser pour déplacer"
                        onMouseDown={() => setSaisie(b.cle)}
                        onMouseUp={() => setSaisie(null)}
                        onKeyDown={(e) => {
                          const pas =
                            e.key === "ArrowUp"
                              ? -1
                              : e.key === "ArrowDown"
                                ? 2
                                : 0;
                          if (!pas) return;
                          e.preventDefault();
                          deplacer(b.cle, i + pas);
                        }}
                        className="flex h-7 w-6 cursor-grab items-center justify-center rounded-full text-faint hover:text-ink active:cursor-grabbing"
                      >
                        <GripVertical size={15} />
                      </span>
                      <span className="pr-1.5 text-[10.8px] font-semibold uppercase tracking-[0.06em] text-muted">
                        {NOM[b.type]}
                      </span>
                      <Commande
                        libelle="Monter le bloc"
                        disabled={i === 0}
                        onClick={() => deplacer(b.cle, i - 1)}
                      >
                        <ArrowUp size={14} />
                      </Commande>
                      <Commande
                        libelle="Descendre le bloc"
                        disabled={i === blocs.length - 1}
                        onClick={() => deplacer(b.cle, i + 2)}
                      >
                        <ArrowDown size={14} />
                      </Commande>
                      <Commande
                        libelle="Retirer le bloc"
                        danger
                        onClick={() => retirer(b)}
                      >
                        <Trash2 size={14} />
                      </Commande>
                    </div>

                    {b.type === "titre" ? (
                      <BlocTitre
                        bloc={b}
                        actif={ici}
                        onChange={(p) => modifier(b.cle, p)}
                      />
                    ) : b.type === "texte" ? (
                      <TexteRiche
                        lignes={b.lignes}
                        actif={ici}
                        onChange={(lignes) => modifier(b.cle, { lignes })}
                      />
                    ) : b.type === "photo" ? (
                      <BlocPhoto
                        bloc={b}
                        resourceId={ressource?.id}
                        envoi={envoiDe(b.local)}
                        onChange={(p) => modifier(b.cle, p)}
                        onRefus={setErreur}
                      />
                    ) : (
                      <BlocVideo
                        bloc={b}
                        resourceId={ressource?.id}
                        envoi={envoiDe(b.local)}
                        onChange={(p) => modifier(b.cle, p)}
                        onRefus={setErreur}
                      />
                    )}
                  </div>
                </Fragment>
              );
            })}
            {blocs.length ? (
              <Repere visible={Boolean(glisse) && cible === blocs.length} />
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 border-t border-dashed border-line pt-4">
            {CATALOGUE.map(({ type, nom, Icone }) => (
              <button
                key={type}
                type="button"
                onClick={() => inserer((cle) => neuf(type, cle), blocs.length)}
                className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[12.6px] font-semibold text-muted hover:border-accent hover:text-accent"
              >
                <Icone size={14} /> {nom}
              </button>
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}
