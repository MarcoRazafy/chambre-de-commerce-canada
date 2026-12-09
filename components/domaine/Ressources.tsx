import type { ReactNode } from "react";
import { CalendarDays, FileText, MessageSquare, Play } from "lucide-react";
import { Card, Pill } from "@/components/ui";
import { fmtDateShort, fmtMoney } from "@/lib/format";
import type { Resource } from "@/lib/types";
import { Visuel } from "@/components/domaine/Visuels";

export function ResourceCard({
  resource,
  footer,
  coin,
}: {
  resource: Resource;
  footer?: ReactNode;
  coin?: ReactNode;
}) {
  const video = resource.fmt === "Vidéo";
  return (
    <Card
      className={`carte-filet filet-fixe filet-bas ${
        resource.type === "gratuit" ? "filet-vert" : "filet-rouge"
      } h-full flex flex-col p-0 transition-shadow hover:shadow-[0_12px_28px_-20px_rgba(15,29,44,0.45)]`}
    >
      <div className="relative">
        <Visuel
          src={resource.cover}
          alt=""
          seed={resource.id}
          className="h-[150px] w-full"
          sizes="(max-width: 768px) 100vw, 400px"
          cadrage={
            resource.fmt === "PDF" || resource.fmt === "DOCX"
              ? "object-top"
              : "object-center"
          }
          icon={video ? <Play size={28} /> : <FileText size={28} />}
        />
        <div className="absolute top-2.5 left-2.5 bg-white rounded-[var(--radius-s)] px-2.5 py-[5px] text-center shadow-[var(--shadow)] min-w-[38px]">
          <div className="font-[family-name:var(--font-display)] font-bold text-[13px] leading-none text-accent-strong">
            {resource.fmt}
          </div>
          <div className="text-[9px] uppercase tracking-[0.05em] font-bold text-muted mt-0.5">
            {resource.taille}
          </div>
        </div>
        {coin ? <div className="absolute top-2.5 right-2.5">{coin}</div> : null}
      </div>

      <div className="p-4 flex-1 flex flex-col">
        <div className="flex gap-1.5 flex-wrap mb-1.5">
          <Pill>{resource.cat}</Pill>
          <Pill tone={resource.type === "gratuit" ? "ok" : "muted"}>
            {resource.type === "gratuit" ? "Gratuit" : fmtMoney(resource.prix)}
          </Pill>
        </div>
        <h3 className="m-0 mb-1.5 text-[15.5px]">{resource.titre}</h3>
        {resource.description ? (
          <p className="m-0 mb-1.5 text-[12.8px] text-muted leading-relaxed line-clamp-2">
            {resource.description}
          </p>
        ) : null}
        <div className="text-[12.3px] text-muted flex gap-3 flex-wrap mt-1">
          <span className="inline-flex items-center gap-1">
            <CalendarDays size={13} /> {fmtDateShort(resource.date)}
          </span>
          {resource.commentaires.length ? (
            <span className="inline-flex items-center gap-1">
              <MessageSquare size={13} /> {resource.commentaires.length}{" "}
              commentaire
              {resource.commentaires.length > 1 ? "s" : ""}
            </span>
          ) : null}
        </div>
        <div className="flex-1" />
        {footer ? (
          <div className="flex gap-2 mt-3 flex-wrap">{footer}</div>
        ) : null}
      </div>
    </Card>
  );
}
