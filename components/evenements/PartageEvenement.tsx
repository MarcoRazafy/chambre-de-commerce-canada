"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { Check, Copy, Link2, Mail, Newspaper, Share2 } from "lucide-react";
import { Modal } from "@/components/Modal";
import { ModalBody } from "@/components/form-bits";
import { liensReseaux, type Reseau } from "@/lib/partage-evenement";

type Props = { titre: string; message: string; court: string; url: string };
/** newsletter : lettre d’annonce déjà remplie (détails et photo de l’événement) */
type PropsFenetre = Props & { newsletter?: string };

const RESEAUX: { cle: Reseau; nom: string; couleur: string; icone: ReactNode }[] = [
  {
    cle: "linkedin",
    nom: "LinkedIn",
    couleur: "#0A66C2",
    icone: <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />,
  },
  {
    cle: "facebook",
    nom: "Facebook",
    couleur: "#1877F2",
    icone: <path d="M9.1 23.69v-7.98H6.63v-3.67H9.1v-1.58c0-4.09 1.85-5.98 5.86-5.98.4 0 .96.04 1.47.1.38.05.76.11 1.14.2v3.33l-.65-.04-.73-.01c-.71 0-1.26.1-1.68.31-.28.14-.52.36-.68.62-.26.42-.37 1-.37 1.75v1.3h3.92l-.39 2.1-.29 1.57h-3.24v8.24C19.4 23.24 24 18.18 24 12.04 24 5.42 18.63.04 12 .04S0 5.42 0 12.04c0 5.63 3.87 10.35 9.1 11.65Z" />,
  },
  {
    cle: "whatsapp",
    nom: "WhatsApp",
    couleur: "#25D366",
    icone: <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.47-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.42.25-.69.25-1.29.18-1.41-.08-.13-.28-.2-.57-.35Zm-5.42 7.4h-.01a9.87 9.87 0 0 1-5.03-1.37l-.36-.22-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88Zm8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.48-8.42Z" />,
  },
  {
    cle: "x",
    nom: "X",
    couleur: "#111111",
    icone: <path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.41l-5.8-7.59-6.64 7.59H.47l8.6-9.83L0 1.15h7.59l5.24 6.93ZM17.61 20.64h2.04L6.49 3.24H4.3Z" />,
  },
];

const avecApercu = (r: Reseau) => r === "linkedin" || r === "facebook";

const sansAbonnement = () => () => {};
const partageNatif = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

function useCopie() {
  const [copie, setCopie] = useState<string | null>(null);
  const copier = async (texte: string, quoi: string) => {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(quoi);
      setTimeout(() => setCopie(null), 4000);
    } catch {
      setCopie(null);
    }
  };
  return { copie, copier };
}

function IconeReseau({ couleur, children, taille = 18 }: { couleur: string; children: ReactNode; taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill={couleur} aria-hidden>
      {children}
    </svg>
  );
}

const TUILE =
  "inline-flex items-center gap-2.5 rounded-[var(--radius-s)] border border-line bg-surface px-3.5 py-2.5 text-[13.5px] font-semibold text-ink no-underline hover:border-faint hover:bg-surface-2 cursor-pointer";

export function BoutonPartage({ titre, message, court, url, newsletter }: PropsFenetre) {
  return (
    <Modal
      title="Partager l’événement"
      trigger={(ouvrir) => (
        <button type="button" onClick={ouvrir} className="btn-contour btn-contour-sm text-ink">
          <Share2 size={14} /> Partager
        </button>
      )}
    >
      {() => <FenetrePartage titre={titre} message={message} court={court} url={url} newsletter={newsletter} />}
    </Modal>
  );
}

function FenetrePartage({ titre, message, court, url, newsletter }: PropsFenetre) {
  const [texte, setTexte] = useState(message);
  const { copie, copier } = useCopie();
  const natif = useSyncExternalStore(sansAbonnement, partageNatif, () => false);
  const liens = liensReseaux(titre, texte, court, url);

  return (
    <ModalBody>
      <label className="block">
        <span className="block text-[12.5px] font-semibold text-muted mb-1.5">Votre message</span>
        <textarea
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          rows={6}
          className="w-full rounded-[var(--radius-s)] border border-line bg-surface text-ink px-3 py-2.5 text-[13.5px] leading-relaxed outline-none focus:border-accent resize-y"
        />
      </label>

      <button type="button" onClick={() => void copier(texte, "message")} className="btn-action w-full justify-center">
        {copie === "message" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {copie === "message" ? "Message copié" : "Copier le message"}
      </button>

      <div className="grid grid-cols-2 gap-2">
        {RESEAUX.map((r) => (
          <a
            key={r.cle}
            href={liens[r.cle]}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => (avecApercu(r.cle) ? void copier(texte, r.nom) : undefined)}
            className={TUILE}
          >
            <IconeReseau couleur={r.couleur}>{r.icone}</IconeReseau> {r.nom}
          </a>
        ))}
        <button type="button" onClick={() => void copier(url, "lien")} className={TUILE}>
          <Link2 size={18} className="text-muted" /> Copier le lien
        </button>
        {newsletter ? (
          <Link href={newsletter} className={TUILE}>
            <Newspaper size={18} className="text-muted" /> Newsletter
          </Link>
        ) : null}
        {natif ? (
          <button type="button" onClick={() => void navigator.share({ title: titre, text: texte, url }).catch(() => {})} className={TUILE}>
            <Share2 size={18} className="text-muted" /> Partager…
          </button>
        ) : null}
      </div>

      <p role="status" className="m-0 min-h-[20px] text-[12.5px] text-success-strong">
        {copie === "lien"
          ? "Lien copié."
          : copie === "message"
            ? "Message copié."
            : copie
              ? `Message copié : collez-le dans votre publication ${copie}.`
              : ""}
      </p>
    </ModalBody>
  );
}

export function LignePartage({ titre, message, court, url }: Props) {
  const { copie, copier } = useCopie();
  const natif = useSyncExternalStore(sansAbonnement, partageNatif, () => false);
  const liens = liensReseaux(titre, message, court, url);
  const rond =
    "grid place-items-center w-9 h-9 rounded-full border border-line bg-surface hover:border-faint hover:bg-surface-2 cursor-pointer no-underline";

  return (
    <div className="flex flex-col items-center gap-2">
      <span className="text-[12.5px] font-semibold text-muted">Partager</span>
      <div className="flex flex-wrap justify-center gap-2">
        {RESEAUX.map((r) => (
          <a
            key={r.cle}
            href={liens[r.cle]}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Partager sur ${r.nom}`}
            title={r.nom}
            onClick={() => (avecApercu(r.cle) ? void copier(message, r.nom) : undefined)}
            className={rond}
          >
            <IconeReseau couleur={r.couleur} taille={16}>{r.icone}</IconeReseau>
          </a>
        ))}
        <a href={liens.email} aria-label="Partager par e-mail" title="E-mail" className={rond}>
          <Mail size={16} className="text-muted" />
        </a>
        <button type="button" onClick={() => void copier(url, "lien")} aria-label="Copier le lien" title="Copier le lien" className={rond}>
          <Link2 size={16} className="text-muted" />
        </button>
        {natif ? (
          <button
            type="button"
            onClick={() => void navigator.share({ title: titre, text: message, url }).catch(() => {})}
            aria-label="Partager"
            title="Partager…"
            className={rond}
          >
            <Share2 size={16} className="text-muted" />
          </button>
        ) : null}
      </div>
      <p role="status" className="m-0 min-h-[18px] text-[12px] text-success-strong text-center">
        {copie === "lien" ? "Lien copié." : copie ? `Message copié : collez-le dans votre publication ${copie}.` : ""}
      </p>
    </div>
  );
}
