/** Illustration SVG de lib/illustrations : son accent suit la couleur principale de l’espace */
export function Illustration({ svg, className = "" }: { svg: string; className?: string }) {
  return <span aria-hidden className={`block text-accent ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}
