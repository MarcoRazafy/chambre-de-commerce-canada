import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Briefcase, Building2, User as UserIcon } from "lucide-react";
import { Card, Pill } from "@/components/ui";
import { Partage } from "@/components/Partage";
import { TexteLie } from "@/components/TexteLie";
import { positionObjet } from "@/lib/cadrage";
import { filetDe } from "@/lib/filets";
import { initialesDe } from "@/lib/avatars";
import type { Contact, Member, Produit } from "@/lib/types";
import { AvatarRond, LogoMark, Visuel } from "@/components/domaine/Visuels";

export function PuceSecteur({
  secteur,
  grand = false,
}: {
  secteur: string;
  grand?: boolean;
}) {
  return (
    <span
      title="Secteur d’activité"
      className={`inline-flex items-center gap-1.5 max-w-full font-semibold rounded-full bg-navy-soft text-navy ${
        grand ? "text-[12.5px] px-3 py-1" : "text-[11.3px] px-2.5 py-[3px]"
      }`}
    >
      <Briefcase size={grand ? 13 : 11} className="shrink-0" />
      <span className="truncate">{secteur}</span>
    </span>
  );
}

const VIGNETTES_PAR_CARTE = 4;

export function MemberCard({
  member,
  href,
}: {
  member: Pick<Member, "id" | "type" | "nom" | "secteur" | "activite" | "produits" | "cover" | "cadrage" | "photo" | "logo">;
  href: string;
}) {
  const swatches = [
    "bg-surface-2 text-muted",
    "bg-surface-3 text-muted",
    "bg-accent-soft text-accent-strong",
  ];
  const avecPhotos = member.produits.some((p) => p.photos.length > 0);
  const vignettes = avecPhotos
    ? member.produits.slice(0, VIGNETTES_PAR_CARTE)
    : member.produits;
  const reste = member.produits.length - vignettes.length;
  return (
    <Link href={href} prefetch className="no-underline block min-w-0">
      <Card
        className={`carte-filet filet-bas ${filetDe(member.id)} h-full flex flex-col transition-shadow hover:shadow-[0_12px_28px_-20px_rgba(15,29,44,0.45)] p-0`}
      >
        <Visuel
          src={member.cover}
          position={positionObjet(member.cadrage)}
          alt=""
          seed={member.id}
          className="h-[150px] w-full"
          sizes="(max-width: 768px) 100vw, 380px"
          icon={
            member.type === "physique" ? (
              <UserIcon size={20} />
            ) : (
              <Building2 size={20} />
            )
          }
        />
        <div className="flex gap-3 px-4 pt-4 pb-3">
          <Partage nom={`membre-${member.id}`}>
            <div className="shrink-0">
              <LogoMark member={member} />
            </div>
          </Partage>
          <div className="min-w-0">
            <h3 className="m-0 mb-1.5 text-[15px]">{member.nom}</h3>
            <PuceSecteur secteur={member.secteur} />
          </div>
        </div>
        {member.type === "physique" ? (
          <div className="flex gap-1.5 flex-wrap px-4 pb-3">
            <Pill icon={<UserIcon size={10} />}>Indépendant</Pill>
          </div>
        ) : null}
        <p className="px-4 text-[12.8px] text-muted flex-1 m-0">
          <TexteLie texte={member.activite} dansUnLien />
        </p>
        <div
          className={`px-4 pt-3 pb-4 ${
            avecPhotos ? "grid grid-cols-4 gap-1.5" : "flex gap-1.5 flex-wrap"
          }`}
        >
          {vignettes.map((prod: Produit, i) => (
            <div
              key={prod.label}
              className={
                avecPhotos
                  ? `relative min-w-0 aspect-square rounded-lg overflow-hidden flex items-center justify-center text-[10px] font-semibold text-center px-1 ${swatches[i % 3]}`
                  : `rounded-md px-2.5 py-1.5 text-[11px] font-semibold ${swatches[i % 3]}`
              }
            >
              {prod.photos[0] ? (
                <Image
                  src={prod.photos[0]}
                  alt={prod.label}
                  width={200}
                  height={200}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                prod.label
              )}
              {reste > 0 && i === vignettes.length - 1 ? (
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white text-[14px] font-bold">
                  +{reste + 1}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </Card>
    </Link>
  );
}

export function NeedsAndInterests({
  member,
  action,
  aRemplir = false,
  sobre = false,
}: {
  member: Pick<Member, "besoins" | "interets">;
  action?: ReactNode;
  aRemplir?: boolean;
  /** Sans barre rouge ni marge haute : le bloc est une section d'une carte. */
  sobre?: boolean;
}) {
  const lignes = [member.besoins, member.interets]
    .flatMap((texte) => (texte ?? "").split("\n"))
    .map((ligne) => ligne.replace(/^\s*[-–—•*]\s*/, "").trim())
    .filter(Boolean);
  if (!lignes.length && !action && !aRemplir) return null;

  return (
    <>
      {sobre ? (
        <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
          <h2 className="text-[17px] m-0">Besoins et intérêts</h2>
          {action}
        </div>
      ) : (
        <div className="flex items-center gap-2.5 mt-[22px] mb-3.5 flex-wrap">
          <div className="w-[3px] self-stretch min-h-[18px] bg-accent rounded-sm" />
          <h2 className="text-[17px] font-semibold m-0">
            Besoins &amp; intérêts
          </h2>
          {action ? (
            <>
              <span className="flex-1" />
              {action}
            </>
          ) : null}
        </div>
      )}
      {!lignes.length ? (
        <p className="m-0 text-[13.4px] text-muted">
          Dites ce que vous recherchez : partenaires, distributeurs,
          financement…
          {aRemplir
            ? " Ajoutez vos besoins depuis « Modifier ma fiche »."
            : null}
        </p>
      ) : null}
      {lignes.length && !sobre ? (
        <div className="text-[12.3px] font-semibold text-muted mb-2">
          Recherche actuellement
        </div>
      ) : null}
      <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
        {lignes.map((ligne, i) => (
          <li
            key={i}
            className="flex gap-2.5 text-[13.4px] text-muted leading-relaxed"
          >
            <span aria-hidden className="text-accent font-bold shrink-0">
              –
            </span>
            <span className="min-w-0">
              <TexteLie texte={ligne} />
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function ListeContacts<C extends Omit<Contact, "invitationEnAttente">>({
  contacts,
  titre = "Contacts",
  intro,
  action,
  actionContact,
  piedContact,
}: {
  contacts: C[];
  titre?: string;
  intro?: string;
  action?: ReactNode;
  actionContact?: (contact: C) => ReactNode;
  piedContact?: (contact: C) => ReactNode;
}) {
  if (!contacts.length) return null;

  return (
    <>
      <div className="flex items-center gap-2.5 mt-[22px] mb-1 flex-wrap">
        <div className="w-[3px] self-stretch min-h-[18px] bg-accent rounded-sm" />
        <h2 className="text-[17px] font-semibold m-0">{titre}</h2>
        {action ? (
          <>
            <span className="flex-1" />
            {action}
          </>
        ) : null}
      </div>
      {intro ? (
        <p className="text-[12.8px] text-muted mt-0 mb-3.5">{intro}</p>
      ) : (
        <div className="mb-3.5" />
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {contacts.map((c) => (
          <div
            key={c.id}
            className="carte-filet filet-fixe filet-bleu border border-line rounded-[var(--radius-m)] p-4 flex gap-3 items-start"
          >
            <AvatarRond
              src={c.photo}
              alt={c.nom}
              initiales={initialesDe(c.nom)}
              taille={42}
              className="bg-accent-soft text-accent-strong"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[13.8px] font-semibold text-ink">
                  {c.nom}
                </span>
                {c.principal ? <Pill>Contact principal</Pill> : null}
              </div>
              <div className="text-[12.5px] text-muted">{c.fonction}</div>
              <a
                href={`mailto:${c.email}`}
                className="block text-[12.8px] text-accent no-underline hover:underline mt-1.5 truncate"
              >
                {c.email}
              </a>
              {c.tel ? (
                <a
                  href={`tel:${c.tel.replace(/\s/g, "")}`}
                  className="block text-[12.8px] text-ink no-underline hover:underline font-[family-name:var(--font-mono)]"
                >
                  {c.tel}
                </a>
              ) : null}
              {piedContact?.(c)}
            </div>
            {actionContact?.(c)}
          </div>
        ))}
      </div>
    </>
  );
}

/** Les contacts en liste : une ligne par personne, outils à droite. */
export function LignesContacts<C extends Omit<Contact, "invitationEnAttente">>({
  contacts,
  actionContact,
  piedContact,
}: {
  contacts: C[];
  actionContact?: (contact: C) => ReactNode;
  piedContact?: (contact: C) => ReactNode;
}) {
  return (
    <ul className="m-0 p-0 list-none divide-y divide-line">
      {contacts.map((c) => (
        <li
          key={c.id}
          className="flex items-start gap-3.5 py-3.5 first:pt-0 last:pb-0"
        >
          <AvatarRond
            src={c.photo}
            alt={c.nom}
            initiales={initialesDe(c.nom)}
            taille={38}
            className="bg-surface-3 text-muted"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[13.8px] font-semibold text-ink">
                {c.nom}
              </span>
              {c.principal ? <Pill>Contact principal</Pill> : null}
            </div>
            <div className="text-[12.5px] text-muted">{c.fonction}</div>
            <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-0.5 text-[12.8px]">
              <a
                href={`mailto:${c.email}`}
                className="min-w-0 text-accent no-underline hover:underline [overflow-wrap:anywhere]"
              >
                {c.email}
              </a>
              {c.tel ? (
                <a
                  href={`tel:${c.tel.replace(/\s/g, "")}`}
                  className="text-ink no-underline hover:underline font-[family-name:var(--font-mono)] whitespace-nowrap"
                >
                  {c.tel}
                </a>
              ) : null}
            </div>
            {piedContact?.(c)}
          </div>
          {actionContact?.(c)}
        </li>
      ))}
    </ul>
  );
}
