const ACCENT = "var(--accent)";
const DOUX = "var(--accent-soft)";
const ENCRE = "var(--text)";

/** Le robot de l’assistant, en grand : accueil du panneau. */
export function Mascotte({ taille = 96 }: { taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 120 120" fill="none" aria-hidden>
      <circle cx="60" cy="64" r="52" fill={DOUX} />
      <path d="M30 108c2-10 14-17 30-17s28 7 30 17a52 52 0 0 1-60 0z" fill="#fff" />
      <circle cx="60" cy="103" r="3.5" fill={ACCENT} />
      <rect x="53" y="82" width="14" height="12" fill="var(--surface-3)" />
      <rect x="19" y="49" width="11" height="20" rx="5.5" fill={ACCENT} />
      <rect x="90" y="49" width="11" height="20" rx="5.5" fill={ACCENT} />
      <rect x="58.5" y="17" width="3" height="15" rx="1.5" fill={ENCRE} />
      <circle cx="60" cy="15" r="6" fill={ACCENT} />
      <rect x="26" y="30" width="68" height="56" rx="20" fill="#fff" />
      <rect x="34" y="40" width="52" height="34" rx="14" fill={ENCRE} />
      <circle cx="49" cy="54.5" r="5" fill="#fff" />
      <circle cx="71" cy="54.5" r="5" fill="#fff" />
      <path d="M53.5 64q6.5 4.5 13 0" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path d="M88 6h20a8 8 0 0 1 8 8v9a8 8 0 0 1-8 8h-9l-8 7v-7.3a8 8 0 0 1-11-7.7v-9a8 8 0 0 1 8-8z" fill={ACCENT} stroke={DOUX} strokeWidth="3" />
      <circle cx="90" cy="18.5" r="2.3" fill="#fff" />
      <circle cx="98" cy="18.5" r="2.3" fill="#fff" />
      <circle cx="106" cy="18.5" r="2.3" fill="#fff" />
    </svg>
  );
}

/** Sa tête seule, d’une couleur : bouton, en-tête et pastille des réponses. */
export function TeteRobot({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <circle cx="12" cy="3.4" r="1.9" />
      <rect x="11.2" y="4.5" width="1.6" height="4" />
      <rect x=".8" y="12" width="1.9" height="5.5" rx=".95" />
      <rect x="21.3" y="12" width="1.9" height="5.5" rx=".95" />
      <path
        fillRule="evenodd"
        d="M8.5 8h7a5 5 0 0 1 5 5v3.5a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5zM9 12.6a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zm6 0a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z"
      />
    </svg>
  );
}
