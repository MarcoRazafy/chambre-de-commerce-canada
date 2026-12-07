/** Valeurs partagées des animations (motion/react) : durées en secondes, courbes, distances en px, échelles, ressorts */
export const motionTokens = {
  duration: {
    instant: 0.08,
    fast: 0.18,
    normal: 0.35,
    slow: 0.6,
    crawl: 1.0,
    /** Une boucle d’attente (barre de chargement) */
    boucle: 1.25,
    /** Un rebond des points d’attente */
    rebond: 1.2,
  },
  /** Avant d’afficher un écran d’attente : rien ne clignote si la réponse arrive vite */
  attente: 0.4,
  /** Si l’attente dure encore après ce délai, l’écran de connexion laisse place au squelette de l’espace */
  relais: 1.4,
  /** Écart entre deux éléments qui s’animent l’un après l’autre (points d’attente) */
  decalage: 0.15,
  easing: {
    smooth: [0.22, 1, 0.36, 1],
    sharp: [0.4, 0, 0.2, 1],
    bounce: [0.34, 1.56, 0.64, 1],
    linear: [0, 0, 1, 1],
    /** Aller-retour régulier, lent aux deux bouts */
    vaEtVient: [0.65, 0, 0.35, 1],
  },
  distance: { xs: 4, sm: 8, md: 16, lg: 24, xl: 48 },
  scale: { subtle: 0.98, press: 0.95, pop: 1.04 },
} as const;

export const springs = {
  snappy: { type: "spring", stiffness: 300, damping: 30 },
  gentle: { type: "spring", stiffness: 120, damping: 14 },
  bouncy: { type: "spring", stiffness: 400, damping: 10 },
  instant: { type: "spring", stiffness: 600, damping: 35 },
  release: { type: "spring", stiffness: 200, damping: 20, restDelta: 0.001 },
} as const;
