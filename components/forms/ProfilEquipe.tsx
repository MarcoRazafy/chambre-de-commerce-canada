"use client";

import { Check, KeyRound, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { BOUTON_NUIT, INPUT } from "@/components/champ-style";
import { ChampPhoto, Field } from "@/components/form-bits";
import { Card } from "@/components/ui";
import { modifierProfilEquipe } from "@/lib/actions/equipe";
import { changerMonMotDePasse } from "@/lib/actions/motdepasse";
import type { User } from "@/lib/types";

const CARTE = "flex flex-col overflow-hidden border-t-[3px] border-t-navy";
const CORPS = "flex flex-col gap-4 px-6 pt-5 pb-6";
const PIED = "mt-auto flex justify-end border-t border-line bg-surface-2/70 px-6 py-3.5";

function Enregistrer({ enCours, children }: { enCours: string; children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={BOUTON_NUIT}>
      {pending ? (
        <>
          <LoaderCircle size={15} className="animate-spin" aria-hidden /> {enCours}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function FormulaireProfilEquipe({ user }: { user: User }) {
  return (
    <Card className={CARTE}>
      <form action={modifierProfilEquipe} className="flex flex-1 flex-col">
        <div className={CORPS}>
          <h2 className="m-0 text-[17px]">Informations personnelles</h2>
          <ChampPhoto name="photo" retirer="retirerPhoto" apercu={user.photo} libelle="Photo de profil" aide="JPEG, PNG ou WebP." rond sobre />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom complet">
              <input name="nom" required defaultValue={user.nom} autoComplete="name" className={INPUT} />
            </Field>
            <Field label="Fonction">
              <input name="fonction" required defaultValue={user.fonction} autoComplete="organization-title" placeholder="Ex. Chargée des adhésions" className={INPUT} />
            </Field>
            <Field label="E-mail">
              <input type="email" name="email" required defaultValue={user.email} autoComplete="email" className={INPUT} />
            </Field>
            <Field label="Téléphone">
              <input type="tel" name="tel" defaultValue={user.tel ?? ""} autoComplete="tel" placeholder="+ indicatif et numéro" className={INPUT} />
            </Field>
          </div>
        </div>
        <div className={PIED}>
          <Enregistrer enCours="Enregistrement…">
            <Check size={15} aria-hidden /> Enregistrer le profil
          </Enregistrer>
        </div>
      </form>
    </Card>
  );
}

export function FormulaireMotDePasse({ email, minimum }: { email: string; minimum: number }) {
  return (
    <Card className={CARTE}>
      <form action={changerMonMotDePasse} className="flex flex-1 flex-col">
        <div className={CORPS}>
          <div>
            <h2 className="m-0 text-[17px]">Mot de passe</h2>
            <p className="m-0 mt-1 text-[13px] text-muted">Vos autres sessions ouvertes seront fermées.</p>
          </div>
          <input type="text" name="identifiant" autoComplete="username" value={email} hidden readOnly />
          <Field label="Mot de passe actuel">
            <input type="password" name="actuel" required autoComplete="current-password" className={INPUT} />
          </Field>
          <Field label="Nouveau mot de passe" hint={`${minimum} caractères au moins.`}>
            <input type="password" name="nouveau" required minLength={minimum} autoComplete="new-password" className={INPUT} />
          </Field>
          <Field label="Confirmation">
            <input type="password" name="confirmation" required minLength={minimum} autoComplete="new-password" className={INPUT} />
          </Field>
        </div>
        <div className={PIED}>
          <Enregistrer enCours="Enregistrement…">
            <KeyRound size={15} aria-hidden /> Changer le mot de passe
          </Enregistrer>
        </div>
      </form>
    </Card>
  );
}
