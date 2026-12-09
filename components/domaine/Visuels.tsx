import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { ImageIcon, User as UserIcon } from "lucide-react";
import type { Member } from "@/lib/types";

export function PhotoPlaceholder({
  seed,
  className = "",
  icon,
  iconSize = 20,
}: {
  seed: string;
  className?: string;
  icon?: ReactNode;
  iconSize?: number;
}) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const green = h % 2 === 0;
  const bg = green
    ? "linear-gradient(135deg, var(--accent-strong), var(--accent))"
    : "linear-gradient(135deg, var(--navy), var(--navy-2))";

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden text-white/90 shrink-0 ${className}`}
      style={{ background: bg }}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.09) 0 2px, transparent 2px 20px)",
        }}
      />
      {icon ?? <ImageIcon size={iconSize} />}
    </div>
  );
}

export function AvatarRond({
  src,
  alt,
  initiales,
  taille,
  className = "",
  style,
  ajuste = "couverture",
}: {
  src?: string | null;
  alt: string;
  initiales: string;
  taille: number;
  className?: string;
  style?: CSSProperties;
  ajuste?: "couverture" | "contenu";
}) {
  if (src) {
    const contenu = ajuste === "contenu";
    return (
      <span
        className={`rounded-full overflow-hidden shrink-0 block ${
          contenu ? "bg-white border border-line p-1.5" : "bg-line"
        }`}
        style={{ width: taille, height: taille }}
      >
        <Image
          src={src}
          alt={alt}
          width={taille}
          height={taille}
          sizes={`${taille}px`}
          className={`w-full h-full ${contenu ? "object-contain" : "object-cover"}`}
        />
      </span>
    );
  }

  return (
    <span
      className={`rounded-full flex items-center justify-center font-bold shrink-0 ${className}`}
      style={{
        ...style,
        width: taille,
        height: taille,
        fontSize: taille * 0.36,
      }}
    >
      {initiales}
    </span>
  );
}

export function LogoMark({
  member,
  size = 46,
}: {
  member: Pick<Member, "id" | "type" | "nom" | "photo" | "logo">;
  size?: number;
}) {
  if (member.type === "physique") {
    if (member.photo) {
      return (
        <AvatarRond
          src={member.photo}
          alt={member.nom}
          initiales=""
          taille={size}
        />
      );
    }
    return (
      <div style={{ width: size, height: size }} className="shrink-0">
        <PhotoPlaceholder
          seed={`rep-${member.id}`}
          className="rounded-full w-full h-full"
          icon={<UserIcon size={size * 0.4} />}
        />
      </div>
    );
  }
  if (member.logo) {
    return (
      <div
        className="rounded-[var(--radius-s)] bg-white border border-line flex items-center justify-center shrink-0 px-2 py-1.5"
        style={{ width: size * 1.75, height: size }}
      >
        <Image
          src={member.logo}
          alt={member.nom}
          width={Math.round(size * 1.75)}
          height={size}
          sizes={`${Math.round(size * 1.75)}px`}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  if (member.photo) {
    return (
      <div
        className="rounded-[var(--radius-s)] overflow-hidden bg-surface-2 border border-line shrink-0"
        style={{ width: size, height: size }}
      >
        <Image
          src={member.photo}
          alt={member.nom}
          width={size}
          height={size}
          sizes={`${size}px`}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={member.nom}
      className="rounded-[var(--radius-s)] bg-surface-2 border border-line text-muted flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <UserIcon size={Math.round(size * 0.5)} aria-hidden />
    </div>
  );
}

export function Visuel({
  src,
  alt,
  seed,
  className = "",
  icon,
  iconSize = 20,
  sizes = "400px",
  cadrage = "object-center",
  position,
}: {
  src?: string | null;
  alt: string;
  seed: string;
  className?: string;
  icon?: ReactNode;
  iconSize?: number;
  sizes?: string;
  cadrage?: "object-center" | "object-top";
  position?: string;
}) {
  if (!src) {
    return (
      <PhotoPlaceholder
        seed={seed}
        className={className}
        icon={icon}
        iconSize={iconSize}
      />
    );
  }
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        className={`object-cover ${cadrage}`}
        style={position ? { objectPosition: position } : undefined}
      />
    </div>
  );
}
