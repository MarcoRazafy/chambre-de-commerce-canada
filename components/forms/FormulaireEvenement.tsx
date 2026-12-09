"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { INPUT } from "@/components/champ-style";
import { ChampPhoto, Field, SubmitButton } from "@/components/form-bits";
import { ChoixDiffusion } from "@/components/forms/ChoixDiffusion";
import { CouleursPagePublique } from "@/components/forms/CouleursPagePublique";
import type { CouleursPage } from "@/lib/couleurs-evenement";
import { ChoixTags } from "@/components/admin/ChoixTags";
import { Card } from "@/components/ui";
import { saveEvent } from "@/lib/actions/evenements/gestion";
import type { CanchamEvent } from "@/lib/types";
import { EditeurBillets } from "@/components/forms/EditeurBillets";
import { EditeurIntervenants, EditeurProgramme } from "@/components/forms/ListesEvenement";

function Rubrique({
  titre,
  aide,
  children,
}: {
  titre: string;
  aide?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="p-6">
      <h2 className="text-[17px] m-0">{titre}</h2>
      {aide ? <p className="text-[13px] text-muted m-0 mt-1">{aide}</p> : null}
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </Card>
  );
}

export function FormulaireEvenement({
  event,
  tousTags,
  tags = [],
  couleursChambre,
}: {
  event?: CanchamEvent;
  tousTags: string[];
  tags?: string[];
  couleursChambre: CouleursPage;
}) {
  const [publique, setPublique] = useState(event?.public ?? true);
  return (
    <form action={saveEvent} className="flex flex-col gap-4">
      {event ? <input type="hidden" name="eventId" value={event.id} /> : null}

      <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px] items-start">
        <div className="flex flex-col gap-4 min-w-0">
          <Rubrique titre="L’essentiel">
            <ChampPhoto
              name="photo"
              retirer="retirerPhoto"
              apercu={event?.photo}
              aide="Affichée en tête de la page de l’événement et sur sa carte."
            />
            <Field label="Titre">
              <input
                name="titre"
                required
                defaultValue={event?.titre}
                placeholder="Ex. Atelier Doing Business in Canada"
                className={INPUT}
              />
            </Field>
            <div className="grid gap-4 grid-cols-2 sm:grid-cols-4">
              <Field label="Date">
                <input
                  type="date"
                  name="date"
                  required
                  defaultValue={event?.date}
                  className={INPUT}
                />
              </Field>
              <Field label="Début" hint="Vide : toute la journée.">
                <input
                  type="time"
                  name="debut"
                  defaultValue={event?.debut ?? ""}
                  className={INPUT}
                />
              </Field>
              <Field label="Fin">
                <input
                  type="time"
                  name="fin"
                  defaultValue={event?.fin ?? ""}
                  className={INPUT}
                />
              </Field>
              <Field label="Format">
                <select
                  name="format"
                  defaultValue={event?.format ?? "Présentiel"}
                  className={INPUT}
                >
                  <option>Présentiel</option>
                  <option>Webinaire</option>
                  <option>Hybride</option>
                </select>
              </Field>
            </div>
            <div className="grid gap-4 grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_160px]">
              <Field label="Lieu" hint="Ville, salle, ou « En ligne ».">
                <input
                  name="lieu"
                  defaultValue={event?.lieu}
                  placeholder="Antananarivo"
                  className={INPUT}
                />
              </Field>
              <Field label="Capacité">
                <input
                  type="number"
                  name="cap"
                  min={1}
                  required
                  defaultValue={event?.cap ?? 80}
                  className={INPUT}
                />
              </Field>
            </div>
          </Rubrique>

          <Rubrique
            titre="Présentation"
            aide="Un paragraphe par idée : laissez une ligne vide entre deux paragraphes."
          >
            <Field label="Description">
              <textarea
                name="desc"
                rows={7}
                defaultValue={event?.desc}
                placeholder="Ce que les participants vont vivre, apprendre, rencontrer…"
                className={INPUT}
              />
            </Field>
            <Field label="À qui s’adresse ce rendez-vous">
              <textarea
                name="pourQui"
                rows={3}
                defaultValue={event?.pourQui ?? ""}
                placeholder="Ex. Dirigeants de PME exportatrices, responsables commerciaux…"
                className={INPUT}
              />
            </Field>
          </Rubrique>

          <Rubrique
            titre="Programme"
            aide="Les étapes s’affichent dans cet ordre sur la page de l’événement."
          >
            <EditeurProgramme initiales={event?.programme ?? []} />
          </Rubrique>

          <Rubrique
            titre="Intervenants"
            aide="Un ou plusieurs, dans l’ordre d’affichage."
          >
            <EditeurIntervenants initiaux={event?.intervenants ?? []} />
          </Rubrique>
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-[88px]">
          <Rubrique titre="Rattacher un tag aux inscrits">
            <ChoixTags name="etiquettes" options={tousTags} initiaux={tags} creation />
          </Rubrique>

          <Rubrique titre="Diffusion">
            <ChoixDiffusion publique={publique} onChange={setPublique} />
          </Rubrique>

          {publique ? (
            <Rubrique titre="Couleurs de la page publique">
              <CouleursPagePublique
                initiales={{ haut: event?.couleurHaut ?? null, pied: event?.couleurPied ?? null, pied2: event?.couleurPied2 ?? null }}
                chambre={couleursChambre}
              />
            </Rubrique>
          ) : null}

          <Rubrique titre="Billets des membres" aide="Ce que paient les membres de la Chambre. Laissez 0 $ si c’est compris dans l’adhésion.">
            <EditeurBillets liste="membres" initiaux={event?.billets?.membres ?? []} nomParDefaut="Standard" />
          </Rubrique>

          {publique ? (
            <Rubrique titre="Billets du public" aide="Pour les personnes qui s’inscrivent depuis la page publique. 0 $ = gratuit.">
              <EditeurBillets liste="public" initiaux={event?.billets?.public ?? []} nomParDefaut="Standard" />
            </Rubrique>
          ) : null}

          <SubmitButton pendingLabel="Enregistrement…" className="w-full">
            <Check size={15} />{" "}
            {event ? "Enregistrer les modifications" : "Publier l’événement"}
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
