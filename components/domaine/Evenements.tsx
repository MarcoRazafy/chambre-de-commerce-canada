import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarDays, CheckCheck, CreditCard, MapPin, Users } from "lucide-react";
import { Card, Pill } from "@/components/ui";
import { Partage } from "@/components/Partage";
import { filetDe } from "@/lib/filets";
import { fmtMoney, parseISO } from "@/lib/format";
import type { CanchamEvent } from "@/lib/types";
import { Visuel } from "@/components/domaine/Visuels";

export function EventCard({
  event,
  href,
  registered = false,
  footer,
}: {
  event: CanchamEvent;
  href?: string;
  registered?: boolean;
  footer?: ReactNode;
}) {
  const d = parseISO(event.date);
  const mois = d
    .toLocaleDateString("fr-FR", { month: "short" })
    .replace(".", "");

  const body = (
    <Card
      className={`carte-filet filet-bas ${href ? "" : "filet-fixe"} ${filetDe(event.id)} h-full flex flex-col transition-shadow hover:shadow-[0_12px_28px_-20px_rgba(15,29,44,0.45)] p-0`}
    >
      <div className="relative">
        <Partage nom={`evenement-${event.id}`}>
          <Visuel
            src={event.photo}
            alt=""
            seed={event.id}
            className="h-[150px] w-full"
            sizes="(max-width: 768px) 100vw, 420px"
            icon={<CalendarDays size={28} />}
          />
        </Partage>
        <div className="absolute top-2.5 left-2.5 bg-white rounded-[var(--radius-s)] px-2.5 py-[5px] text-center shadow-[var(--shadow)] min-w-[38px]">
          <div className="font-[family-name:var(--font-display)] font-bold text-base leading-none text-accent-strong">
            {d.getDate()}
          </div>
          <div className="text-[9px] uppercase tracking-[0.05em] font-bold text-muted">
            {mois}
          </div>
        </div>
        {registered ? (
          <div className="absolute top-2.5 right-2.5">
            <Pill tone="ok" icon={<CheckCheck size={10} />}>
              Inscrit
            </Pill>
          </div>
        ) : null}
      </div>
      <div className="p-4 flex-1 flex flex-col">
        <div className="self-start mb-1.5">
          <Pill>{event.format}</Pill>
        </div>
        <h3 className="m-0 mb-1.5 text-[15.5px]">{event.titre}</h3>
        <EventMeta event={event} />
        <div className="flex-1" />
        {footer ? (
          <div className="flex gap-2 mt-3 flex-wrap">{footer}</div>
        ) : null}
      </div>
    </Card>
  );

  return href ? (
    <Link href={href} prefetch className="no-underline block min-w-0">
      {body}
    </Link>
  ) : (
    body
  );
}

export function EventMeta({ event }: { event: CanchamEvent }) {
  return (
    <div className="text-[12.3px] text-muted flex gap-3 flex-wrap mt-1">
      <span className="inline-flex items-center gap-1">
        <MapPin size={13} /> {event.lieu}
      </span>
      <span className="inline-flex items-center gap-1">
        <Users size={13} /> {event.inscrits}/{event.cap}
      </span>
      <span className="inline-flex items-center gap-1">
        <CreditCard size={13} />{" "}
        {event.payant ? fmtMoney(event.prix) : "Gratuit"}
      </span>
    </div>
  );
}
