"use client";

import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { ImagePlus, RotateCw, TriangleAlert, Upload, Video } from "lucide-react";
import { JetonsEnvoyes, pourcentage, useEnvois, type Envoi } from "@/components/EnvoisSuivis";
import { INPUT } from "@/components/champ-style";
import { lienVideo } from "@/lib/blocs";
import { PLAFOND_FICHIER, PLAFOND_FICHIER_MO } from "@/lib/plafonds";
import { ACCEPT_VIDEO, formatVideo } from "@/lib/video-presentation";
import { ChoixCouleur } from "./ChoixCouleur";
import { VideoEnLien } from "./PageRessource";
import { ALIGNEMENTS, CLASSE_ALIGNEMENT, type EditePhoto, type EditeTitre, type EditeVideo } from "@/components/ressources/editeur-commun";

export function Repere({ visible }: { visible: boolean }) {
  return (
    <div className="flex h-3.5 items-center" aria-hidden>
      <span
        className={`h-[3px] w-full rounded-full ${visible ? "bg-accent" : ""}`}
      />
    </div>
  );
}

export function Commande({
  libelle,
  danger = false,
  children,
  ...attributs
}: { libelle: string; danger?: boolean } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      title={libelle}
      aria-label={libelle}
      {...attributs}
      className={`flex h-7 w-7 items-center justify-center rounded-full text-muted disabled:opacity-30 ${
        danger
          ? "hover:bg-accent-soft hover:text-accent"
          : "hover:bg-surface-3 hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

export function ChampAuto({
  className = "",
  ...attributs
}: ComponentProps<"textarea">) {
  const champ = useRef<HTMLTextAreaElement>(null);
  const ajuster = () => {
    const el = champ.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };
  useLayoutEffect(ajuster);
  return (
    <textarea
      ref={champ}
      rows={1}
      {...attributs}
      onInput={(e) => {
        ajuster();
        attributs.onInput?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.preventDefault();
      }}
      className={`champ-fondu block w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-ink placeholder:text-faint ${className}`}
    />
  );
}

export function BlocTitre({
  bloc,
  actif,
  onChange,
}: {
  bloc: EditeTitre;
  actif: boolean;
  onChange: (partiel: Partial<EditeTitre>) => void;
}) {
  const choix = (enfonce: boolean) =>
    `h-7 rounded-full px-2.5 text-[12px] font-semibold ${
      enfonce ? "bg-accent-soft text-accent" : "text-muted hover:text-ink"
    }`;
  return (
    <>
      {actif ? (
        <div className="mb-2 rounded-[var(--radius-m)] border border-line bg-surface shadow-[0_8px_20px_-14px_rgb(15_29_44/0.45)]">
          <div className="flex flex-wrap items-center gap-1 px-1.5 py-1.5">
            <button
              type="button"
              aria-pressed={bloc.niveau === 2}
              onClick={() => onChange({ niveau: 2 })}
              className={choix(bloc.niveau === 2)}
            >
              Grand titre
            </button>
            <button
              type="button"
              aria-pressed={bloc.niveau === 3}
              onClick={() => onChange({ niveau: 3 })}
              className={choix(bloc.niveau === 3)}
            >
              Sous-titre
            </button>
            <span className="mx-1 h-5 w-px bg-line" aria-hidden />
            {ALIGNEMENTS.map(({ valeur, nom, Icone }) => (
              <button
                key={nom}
                type="button"
                title={nom}
                aria-label={nom}
                aria-pressed={bloc.alignement === valeur}
                onClick={() => onChange({ alignement: valeur })}
                className={`flex h-7 w-7 items-center justify-center rounded-full ${
                  bloc.alignement === valeur
                    ? "bg-accent-soft text-accent"
                    : "text-muted hover:text-ink"
                }`}
              >
                <Icone size={15} />
              </button>
            ))}
          </div>
          <ChoixCouleur
            libelle="Couleur du titre"
            actuelle={bloc.couleur ?? null}
            onChoisir={(couleur) => onChange({ couleur: couleur ?? undefined })}
            className="border-t border-line px-2.5 py-2"
          />
        </div>
      ) : null}
      <ChampAuto
        value={bloc.texte}
        maxLength={200}
        placeholder={bloc.niveau === 2 ? "Titre" : "Sous-titre"}
        aria-label={bloc.niveau === 2 ? "Titre" : "Sous-titre"}
        onChange={(e) => onChange({ texte: e.target.value })}
        style={bloc.couleur ? { color: bloc.couleur } : undefined}
        className={`titre ${
          bloc.niveau === 2
            ? "text-[26px] leading-tight"
            : "text-[20px] leading-snug"
        } ${bloc.alignement ? CLASSE_ALIGNEMENT[bloc.alignement] : ""}`}
      />
    </>
  );
}

function ZoneDepot({
  accept,
  icone,
  invite,
  aide,
  onFichier,
}: {
  accept: string;
  icone: ReactNode;
  invite: string;
  aide: string;
  onFichier: (f: File) => void;
}) {
  const [survol, setSurvol] = useState(false);
  return (
    <label
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        e.stopPropagation();
        setSurvol(true);
      }}
      onDragLeave={() => setSurvol(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        e.stopPropagation();
        setSurvol(false);
        const f = e.dataTransfer.files[0];
        if (f) onFichier(f);
      }}
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-m)] border-2 border-dashed px-4 py-9 text-center ${
        survol
          ? "border-accent bg-accent-soft"
          : "border-line bg-surface-2 hover:border-faint"
      }`}
    >
      <span className="text-muted">{icone}</span>
      <span className="text-[13.4px] font-semibold text-ink">{invite}</span>
      <span className="text-[11.8px] text-faint">{aide}</span>
      <input
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFichier(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}

function SuiviEnvoi({
  envoi,
  onReessayer,
}: {
  envoi: Envoi | null;
  onReessayer: () => void;
}) {
  if (!envoi || (envoi.termine && !envoi.erreur)) return null;
  const pct = pourcentage(envoi);
  return (
    <div role="status" aria-live="polite" className="mt-2">
      {envoi.erreur ? (
        <div className="flex flex-wrap items-center gap-2 text-[12.6px] font-semibold text-accent">
          <TriangleAlert size={15} /> L’envoi s’est interrompu.
          <button
            type="button"
            onClick={onReessayer}
            className="inline-flex items-center gap-1 rounded-full border border-accent/40 px-2.5 py-1 hover:bg-accent-soft"
          >
            <RotateCw size={13} /> Réessayer
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-[12px] font-semibold text-muted">
            <span>Envoi…</span>
            <span className="tabular-nums text-ink">{pct} %</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
        </>
      )}
    </div>
  );
}

const renvoyer = (f: File) => new File([f], f.name, { type: f.type });

const BOUTON_MEDIA =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[12.4px] font-semibold text-ink hover:border-accent hover:text-accent";

export function BlocPhoto({
  bloc,
  resourceId,
  envoi,
  onChange,
  onRefus,
}: {
  bloc: EditePhoto;
  resourceId?: string;
  envoi: Envoi | null;
  onChange: (partiel: Partial<EditePhoto>) => void;
  onRefus: (message: string) => void;
}) {
  const vue =
    bloc.apercu ??
    (bloc.fichier && resourceId
      ? `/api/ressources/${resourceId}/blocs/${bloc.fichier}`
      : null);
  const choisir = (f: File) => {
    if (!f.type.startsWith("image/")) {
      onRefus(`« ${f.name} » n’est pas une photo : JPEG, PNG ou WebP.`);
      return;
    }
    if (f.size > PLAFOND_FICHIER) {
      onRefus(`« ${f.name} » dépasse ${PLAFOND_FICHIER_MO} Mo.`);
      return;
    }
    onChange({ local: f, apercu: URL.createObjectURL(f) });
  };

  if (!vue) {
    return (
      <ZoneDepot
        accept="image/jpeg,image/png,image/webp"
        icone={<ImagePlus size={26} />}
        invite="Choisir une photo"
        aide="JPEG, PNG ou WebP — ou glissez-la ici. Elle est redimensionnée à l’envoi."
        onFichier={choisir}
      />
    );
  }
  return (
    <figure className="m-0">
      <div className="relative overflow-hidden rounded-[var(--radius-m)] bg-surface-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={vue}
          alt=""
          draggable={false}
          className="block h-auto w-full"
        />
        <label className={`${BOUTON_MEDIA} absolute right-2.5 top-2.5`}>
          <Upload size={13} /> Remplacer
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) choisir(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <SuiviEnvoi
        envoi={envoi}
        onReessayer={() =>
          bloc.local && onChange({ local: renvoyer(bloc.local) })
        }
      />
      <input
        value={bloc.legende}
        maxLength={300}
        placeholder="Légende (facultative)"
        aria-label="Légende de la photo"
        onChange={(e) => onChange({ legende: e.target.value })}
        className="champ-fondu mt-2 w-full border-0 bg-transparent p-0 text-center text-[13px] text-muted placeholder:text-faint"
      />
    </figure>
  );
}

export function BlocVideo({
  bloc,
  resourceId,
  envoi,
  onChange,
  onRefus,
}: {
  bloc: EditeVideo;
  resourceId?: string;
  envoi: Envoi | null;
  onChange: (partiel: Partial<EditeVideo>) => void;
  onRefus: (message: string) => void;
}) {
  const vue =
    bloc.apercu ??
    (bloc.fichier && resourceId
      ? `/api/ressources/${resourceId}/blocs/${bloc.fichier}`
      : null);
  const lien = bloc.url.trim();
  const video = lien ? lienVideo(lien) : null;
  const choisir = (f: File) => {
    if (!formatVideo(f.name)) {
      onRefus(`« ${f.name} » : envoyez une vidéo MP4, WebM ou MOV.`);
      return;
    }
    if (f.size > PLAFOND_FICHIER) {
      onRefus(`« ${f.name} » dépasse ${PLAFOND_FICHIER_MO} Mo.`);
      return;
    }
    onChange({ local: f, apercu: URL.createObjectURL(f) });
  };
  const onglet = (enfonce: boolean) =>
    `h-7 rounded-full px-3 text-[12.2px] font-semibold ${
      enfonce ? "bg-surface text-accent shadow-sm" : "text-muted hover:text-ink"
    }`;

  return (
    <>
      <div className="mb-2.5 inline-flex rounded-full border border-line bg-surface-2 p-0.5">
        <button
          type="button"
          aria-pressed={bloc.source === "fichier"}
          onClick={() => onChange({ source: "fichier" })}
          className={onglet(bloc.source === "fichier")}
        >
          Déposer un fichier
        </button>
        <button
          type="button"
          aria-pressed={bloc.source === "lien"}
          onClick={() => onChange({ source: "lien" })}
          className={onglet(bloc.source === "lien")}
        >
          Coller un lien
        </button>
      </div>

      {bloc.source === "lien" ? (
        <>
          <input
            type="url"
            inputMode="url"
            value={bloc.url}
            maxLength={500}
            placeholder="Lien YouTube, Vimeo ou Google Drive"
            aria-label="Lien de la vidéo"
            onChange={(e) => onChange({ url: e.target.value })}
            className={INPUT}
          />
          {!lien ? (
            <p className="m-0 mt-1.5 text-[12px] text-faint">
              YouTube, Vimeo ou Google Drive : la vidéo se lira dans la page,
              sans quitter la plateforme.
            </p>
          ) : video ? (
            <div className="mt-2.5">
              <VideoEnLien url={lien} titre="Aperçu de la vidéo" />
              {video.plateforme === "drive" ? (
                <p className="m-0 mt-2 flex items-start gap-1.5 text-[12.4px] text-muted">
                  <TriangleAlert
                    size={14}
                    className="mt-0.5 shrink-0 text-warn"
                  />
                  <span>
                    Dans Google Drive, partagez le fichier à «{"\u00a0"}Tous les
                    utilisateurs disposant du lien{"\u00a0"}». Sinon, les
                    membres verront une demande d’accès à la place de la vidéo.
                  </span>
                </p>
              ) : null}
            </div>
          ) : (
            <p className="m-0 mt-1.5 text-[12.4px] font-semibold text-accent">
              Lien non reconnu : collez l’adresse d’une vidéo YouTube, Vimeo ou
              Google Drive.
            </p>
          )}
        </>
      ) : vue ? (
        <>
          <div className="overflow-hidden rounded-[var(--radius-m)] bg-black">
            <video
              src={vue}
              controls
              playsInline
              preload="metadata"
              className="block h-auto max-h-[480px] w-full"
            />
          </div>
          <SuiviEnvoi
            envoi={envoi}
            onReessayer={() =>
              bloc.local && onChange({ local: renvoyer(bloc.local) })
            }
          />
          <label className={`${BOUTON_MEDIA} mt-2.5`}>
            <Upload size={13} /> Remplacer la vidéo
            <input
              type="file"
              accept={ACCEPT_VIDEO}
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) choisir(f);
                e.target.value = "";
              }}
            />
          </label>
        </>
      ) : (
        <ZoneDepot
          accept={ACCEPT_VIDEO}
          icone={<Video size={26} />}
          invite="Choisir une vidéo"
          aide={`MP4, WebM ou MOV · ${PLAFOND_FICHIER_MO} Mo au plus — ou glissez-la ici.`}
          onFichier={choisir}
        />
      )}
    </>
  );
}

export function ChampCouverture({ actuelle }: { actuelle: string | null }) {
  const [fichiers, setFichiers] = useState<File[]>([]);
  const [choisie, setChoisie] = useState<string | null>(null);
  const [retiree, setRetiree] = useState(false);
  const { jetons } = useEnvois(fichiers);
  const vue = choisie ?? (retiree ? null : actuelle);
  return (
    <div>
      <span className="mb-1.5 block text-[12.3px] font-semibold text-muted">
        Couverture
      </span>
      <div className="flex aspect-[16/9] items-center justify-center overflow-hidden rounded-[var(--radius-m)] border border-line bg-surface-2">
        {vue ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={vue} alt="" className="h-full w-full object-cover" />
          </>
        ) : (
          <span className="flex flex-col items-center gap-1 text-[12px] text-faint">
            <ImagePlus size={20} /> Aucune couverture
          </span>
        )}
      </div>
      <label className={`${BOUTON_MEDIA} mt-2`}>
        <ImagePlus size={13} />
        {vue ? "Remplacer" : "Choisir une image"}
        <input
          type="file"
          name={jetons ? undefined : "couverture"}
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setChoisie(f ? URL.createObjectURL(f) : null);
            setFichiers(f ? [f] : []);
            if (f) setRetiree(false);
          }}
        />
      </label>
      <JetonsEnvoyes name="couverture" jetons={jetons} />
      {actuelle && !choisie ? (
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-[12.4px] text-muted">
          <input
            type="checkbox"
            name="retirerCouverture"
            value="1"
            checked={retiree}
            onChange={(e) => setRetiree(e.target.checked)}
          />
          Retirer la couverture actuelle
        </label>
      ) : null}
      <span className="mt-1.5 block text-[11.5px] text-faint">
        Sans couverture, la première photo de la page en tient lieu.
      </span>
    </div>
  );
}
