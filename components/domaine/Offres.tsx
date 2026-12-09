import Image from "next/image";
import type { ReactNode } from "react";
import { CreditCard, Tag } from "lucide-react";
import { Card, Pill } from "@/components/ui";
import { TexteLie } from "@/components/TexteLie";
import { ModaleOffre } from "@/components/ModaleOffre";
import { positionObjet } from "@/lib/cadrage";
import { fmtMoney } from "@/lib/format";
import type { CanchamService, Offer } from "@/lib/types";
import { Visuel } from "@/components/domaine/Visuels";

export function OfferCard({
  offer,
  carre = false,
  className = "",
  etiquette,
}: {
  offer: Offer;
  etiquette?: ReactNode;
  carre?: boolean;
  className?: string;
}) {
  return (
    <ModaleOffre offre={offer}>
      <Card
        className={`group carte-filet filet-bas filet-degrade p-0 ${carre ? "w-full aspect-square" : "h-full"} flex flex-col overflow-hidden transition-shadow hover:shadow-[0_12px_28px_-20px_rgba(15,29,44,0.45)] ${className}`}
      >
        <div
          className={`relative overflow-hidden ${carre ? "flex-1 min-h-0" : ""}`}
        >
          {etiquette ? (
            <span className="absolute left-2.5 top-2.5 z-[2] inline-flex max-w-[calc(100%-20px)] items-center gap-1.5 rounded-full bg-[#0f1d2c]/90 px-2.5 py-1 text-[11.5px] font-semibold leading-none text-white shadow-[0_2px_8px_rgba(0,0,0,0.25)]">
              {etiquette}
            </span>
          ) : null}
          <Visuel
            src={offer.cover}
            position={offer.cadrage ? positionObjet(offer.cadrage) : undefined}
            alt={offer.titre}
            seed={offer.id}
            className={`${carre ? "h-full" : "h-[88px]"} w-full transition-transform duration-500 group-hover:scale-[1.04]`}
            sizes={
              carre
                ? "(max-width: 640px) 100vw, 460px"
                : "(max-width: 640px) 100vw, 240px"
            }
            iconSize={carre ? 28 : 18}
          />
        </div>
        <div className={`p-4 flex flex-col ${carre ? "shrink-0" : "flex-1"}`}>
          <Pill className="self-start">{offer.membre}</Pill>
          <div className="font-semibold text-[13.2px] mt-2 mb-1 line-clamp-2 [overflow-wrap:anywhere]">
            {offer.titre}
          </div>
          {offer.prix ? (
            <div className="text-[13.2px] font-bold text-accent mb-1 [overflow-wrap:anywhere]">{offer.prix}</div>
          ) : null}
          <div className="text-[12.4px] text-muted leading-relaxed line-clamp-2 [overflow-wrap:anywhere]">
            <TexteLie texte={offer.desc} dansUnLien />
          </div>
        </div>
      </Card>
    </ModaleOffre>
  );
}

export function ServiceCard({
  service,
  action,
}: {
  service: CanchamService;
  action?: ReactNode;
}) {
  const gratuit = service.type === "gratuit";
  const Icone = gratuit ? Tag : CreditCard;
  return (
    <Card
      className={`tuile-hote carte-filet filet-fixe filet-bas ${gratuit ? "filet-vert" : "filet-rouge"} p-0 flex flex-col`}
    >
      <div className="relative h-[168px] shrink-0">
        {service.image ? (
          <>
            <Image
              src={service.image}
              alt=""
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 420px"
              className="object-cover"
            />
            <span className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/35 to-transparent" />
          </>
        ) : (
          <div
            className="absolute inset-0 overflow-hidden text-white"
            style={{
              background: gratuit
                ? "linear-gradient(135deg, #00502e, #007140 55%, #138a58)"
                : "var(--bouton-rouge)",
            }}
          >
            <span
              className="absolute inset-0"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.07) 0 2px, transparent 2px 22px)",
              }}
            />
            <Icone
              size={128}
              strokeWidth={1.25}
              className="absolute -right-5 -bottom-9 opacity-[0.16] rotate-[-12deg]"
            />
          </div>
        )}
        <span
          className={`absolute top-3 right-3 rounded-full bg-white/95 px-3 py-1 text-[12px] font-bold shadow-[0_4px_14px_-6px_rgb(0_0_0/0.45)] ${
            gratuit ? "text-success-strong" : "text-ink"
          }`}
        >
          {gratuit ? "Gratuit" : fmtMoney(service.prix)}
        </span>
      </div>

      <div className="relative flex flex-col flex-1 px-[22px] pb-[22px]">
        <div
          className={`tuile tuile-sm -mt-[23px] mb-3.5 ring-4 ring-surface ${gratuit ? "tuile-verte" : "tuile-rouge"}`}
        >
          <Icone size={22} />
        </div>
        <div className="font-bold text-[15px] leading-snug mb-1.5">
          {service.titre}
        </div>
        <p className="text-[12.8px] text-muted leading-relaxed m-0 flex-1">
          <TexteLie texte={service.desc} />
        </p>
        {action ? <div className="mt-4 flex gap-1.5">{action}</div> : null}
      </div>
    </Card>
  );
}
