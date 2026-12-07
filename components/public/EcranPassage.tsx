"use client";

import { createPortal, useFormStatus } from "react-dom";
import { motion, useReducedMotion } from "motion/react";
import { LogoOfficiel } from "@/components/public/Marque";
import { motionTokens } from "@/lib/motion-tokens";

const { duration, easing, distance, scale, attente } = motionTokens;

/**
 * Écran d’attente pendant l’envoi d’un formulaire (connexion, nouveau mot de passe, demande d’adhésion) : le logo, puis une
 * barre de chargement. Il n’apparaît qu’après un court délai, pour ne pas clignoter quand la réponse arrive vite.
 * message : lu par les lecteurs d’écran ; affiché avec detail seulement si detail est fourni.
 * Rendu seulement côté client, pendant l’envoi (aucun écart avec le rendu serveur), dans le cadre de connexion pour
 * prendre la couleur principale de la Chambre.
 */
export function EcranPassage({ message, detail }: { message: string; detail?: string }) {
  const { pending } = useFormStatus();
  const calme = useReducedMotion();
  if (!pending) return null;

  return createPortal(
    <motion.div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="fixed inset-0 z-[300] grid place-items-center bg-white px-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: duration.fast, delay: attente }}
    >
      <div className="flex flex-col items-center gap-8 text-center">
        <motion.div
          aria-hidden
          initial={calme ? { opacity: 0 } : { opacity: 0, y: distance.sm, scale: scale.subtle, filter: "blur(6px)" }}
          animate={calme ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: calme ? duration.fast : duration.slow, ease: easing.smooth, delay: attente }}
        >
          <LogoOfficiel className="text-[26px]" priority />
        </motion.div>

        <motion.div
          aria-hidden
          className="relative h-[3px] w-[148px] overflow-hidden rounded-full bg-line"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: calme ? duration.fast : duration.normal, delay: attente + duration.normal }}
        >
          <motion.span
            className="absolute inset-y-0 left-0 w-1/2 rounded-full"
            style={{ background: "linear-gradient(90deg, transparent, var(--accent) 40%, var(--accent) 60%, transparent)" }}
            initial={{ x: calme ? "50%" : "-100%" }}
            animate={calme ? undefined : { x: ["-100%", "200%"] }}
            transition={{ duration: duration.boucle, ease: easing.vaEtVient, repeat: Infinity }}
          />
        </motion.div>

        {detail ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: calme ? duration.fast : duration.normal, delay: attente + duration.normal }}
          >
            <p className="m-0 text-[16px] font-semibold text-ink">{message}</p>
            <p className="m-0 mt-1 text-[14px] text-muted">{detail}</p>
          </motion.div>
        ) : (
          <span className="sr-only">{message}</span>
        )}
      </div>
    </motion.div>,
    document.querySelector(".cadre-auth") ?? document.body,
  );
}
