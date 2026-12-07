"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { LogoOfficiel } from "@/components/public/Marque";
import { LogoEspace } from "@/components/LogoEspace";
import { Bloc, SqueletteCompteurs, SqueletteEnTete, SquelettePanneau } from "@/components/Squelette";
import { motionTokens } from "@/lib/motion-tokens";

const { duration, easing, distance, scale, attente, relais, decalage } = motionTokens;

/** La Chambre de cette adresse, quand on la connaît avant la connexion : son logo et la couleur des textes de ses barres */
export type ApercuChambre = {
  nom: string;
  /** Logo affiché pendant la connexion */
  logo: string;
  /** Logo de la barre latérale (vide : celui de L’Alliée Virtuelle) et sa taille réglée */
  logoMenu: string | null;
  tailleMenu?: number;
  texteLaterale: string;
  texteHaut: string;
};

/**
 * Écran d’attente pendant l’envoi d’un formulaire (connexion, nouveau mot de passe, demande d’adhésion) : le logo et trois
 * points qui rebondissent, de la couleur principale de la Chambre. Il n’apparaît qu’après un court délai, pour ne pas
 * clignoter quand la réponse arrive vite.
 * espace : si l’attente dure, l’écran laisse place au squelette de l’espace qui s’ouvre (barre latérale, barre du haut,
 * contenu), aux couleurs de la Chambre si on la connaît, en gris sinon.
 * message : lu par les lecteurs d’écran ; affiché avec detail seulement si detail est fourni.
 * Rendu seulement côté client, pendant l’envoi, dans le cadre de connexion pour prendre les couleurs de la Chambre.
 */
export function EcranPassage({
  message,
  detail,
  espace = false,
  chambre = null,
}: {
  message: string;
  detail?: string;
  espace?: boolean;
  chambre?: ApercuChambre | null;
}) {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return createPortal(<Ecran message={message} detail={detail} espace={espace} chambre={chambre} />, document.querySelector(".cadre-auth") ?? document.body);
}

function Ecran({ message, detail, espace, chambre }: { message: string; detail?: string; espace: boolean; chambre: ApercuChambre | null }) {
  const calme = useReducedMotion();
  const [squelette, setSquelette] = useState(false);

  useEffect(() => {
    if (!espace) return;
    const minuterie = setTimeout(() => setSquelette(true), relais * 1000);
    return () => clearTimeout(minuterie);
  }, [espace]);

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="fixed inset-0 z-[300] bg-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: duration.fast, delay: attente }}
    >
      {detail ? null : <span className="sr-only">{message}</span>}
      <AnimatePresence initial={false}>
        {squelette ? (
          <motion.div
            key="espace"
            aria-hidden
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: calme ? duration.fast : duration.normal, ease: easing.smooth }}
          >
            <SqueletteEspace chambre={chambre} />
          </motion.div>
        ) : (
          <motion.div key="points" className="absolute inset-0 grid place-items-center px-6" exit={{ opacity: 0 }} transition={{ duration: duration.fast }}>
            <div className="flex flex-col items-center gap-7 text-center">
              <motion.div
                aria-hidden
                initial={calme ? { opacity: 0 } : { opacity: 0, y: distance.sm, scale: scale.subtle, filter: "blur(6px)" }}
                animate={calme ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                transition={{ duration: calme ? duration.fast : duration.slow, ease: easing.smooth, delay: attente }}
              >
                {chambre ? (
                  <Image src={chambre.logo} alt="" width={400} height={160} priority sizes="240px" className="block h-14 w-auto max-w-[240px] object-contain" />
                ) : (
                  <LogoOfficiel className="text-[26px]" priority />
                )}
              </motion.div>

              <div aria-hidden className="flex h-4 items-center gap-2">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="size-2 rounded-full bg-[var(--accent)]"
                    initial={{ opacity: 0.35 }}
                    animate={calme ? { opacity: [0.35, 1, 0.35] } : { y: [0, -distance.sm, 0, 0], opacity: [0.35, 1, 0.35, 0.35] }}
                    transition={{
                      duration: duration.rebond,
                      ease: easing.vaEtVient,
                      times: calme ? undefined : [0, 0.3, 0.6, 1],
                      repeat: Infinity,
                      delay: attente + i * decalage,
                    }}
                  />
                ))}
              </div>

              {detail ? (
                <div>
                  <p className="m-0 text-[16px] font-semibold text-ink">{message}</p>
                  <p className="m-0 mt-1 text-[14px] text-muted">{detail}</p>
                </div>
              ) : null}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

const voile = (c: string, part: number) => `color-mix(in srgb, ${c} ${part}%, transparent)`;

/** L’espace qui s’ouvre, dessiné en blocs : même barre latérale, même barre du haut, même contenu que l’accueil */
function SqueletteEspace({ chambre }: { chambre: ApercuChambre | null }) {
  // Sur les barres de la Chambre, les blocs prennent la couleur de leurs textes, à peine visible
  const sur = (texte: string | undefined) =>
    texte ? { backgroundColor: voile(texte, 14), backgroundImage: `linear-gradient(90deg, transparent 25%, ${voile(texte, 12)} 37%, transparent 63%)` } : undefined;
  const lat = sur(chambre?.texteLaterale);
  // Barre latérale claire (texte foncé) : un filet la sépare du contenu, comme dans l’espace
  const menuClair = Boolean(chambre && chambre.texteLaterale.toLowerCase() !== "#ffffff");
  const haut = sur(chambre?.texteHaut);

  return (
    <div className="flex h-full bg-white">
      <aside
        className={`hidden lg:flex w-[274px] shrink-0 flex-col ${chambre ? (menuClair ? "shadow-[inset_-1px_0_0_rgb(15_29_44/0.1)]" : "") : "bg-surface-2 border-r border-line"}`}
        style={chambre ? { background: "var(--laterale)" } : undefined}
      >
        <div className="px-5 pt-7 pb-6">
          {chambre ? <LogoEspace logo={chambre.logoMenu} nom={chambre.nom} taille={chambre.tailleMenu} centre /> : <Bloc className="mx-auto h-24 w-24 rounded-2xl" />}
        </div>
        <div className="flex flex-col gap-1.5 px-3.5">
          {[62, 78, 54, 70, 48, 66, 58].map((largeur, i) => (
            <div key={i} className="flex h-10 items-center gap-3 px-3">
              <Bloc className="size-5 shrink-0 rounded-md" style={lat} />
              <Bloc className="h-3" style={{ width: `${largeur}%`, ...lat }} />
            </div>
          ))}
        </div>
        <div className={`mt-auto flex items-center gap-3 border-t px-5 py-5 ${chambre ? "" : "border-line"}`} style={chambre ? { borderColor: voile(chambre.texteLaterale, 14) } : undefined}>
          <Bloc className="size-9 shrink-0 rounded-full" style={lat} />
          <Bloc className="h-3 w-28" style={lat} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div
          className={`flex h-16 shrink-0 items-center gap-4 px-4 md:px-7 ${chambre ? "" : "border-b border-line bg-white"}`}
          style={chambre ? { background: "var(--superieure)" } : undefined}
        >
          <Bloc className="h-10 w-[min(420px,55%)] rounded-lg" style={haut} />
          <div className="ml-auto flex items-center gap-3">
            <Bloc className="size-9 rounded-full" style={haut} />
            <Bloc className="size-9 rounded-full" style={haut} />
          </div>
        </div>
        <div className="mx-auto w-full max-w-[1600px] flex-1 overflow-hidden px-4 pt-6 md:px-6">
          <SqueletteEnTete />
          <SqueletteCompteurs />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
            <SquelettePanneau lignes={5} />
            <SquelettePanneau lignes={3} />
          </div>
        </div>
      </div>
    </div>
  );
}
