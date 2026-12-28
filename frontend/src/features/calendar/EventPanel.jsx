"use client";

import {
  CalendarDays,
  ChevronDown,
  ClipboardList,
  ListChecks,
  Mail,
  X,
} from "lucide-react";
import { AiBlock } from "@/components/ui/AiBlock";
import { CeoOnlyBadge } from "@/components/ui/CeoOnlyBadge";
import { CitedText } from "@/components/ui/CitedText";
import { IconButton } from "@/components/ui/IconButton";
import { PriorityBadge } from "@/components/ui/PriorityBadge";
import { SourceChip } from "@/components/ui/SourceChip";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { TASK_STATUS_LABELS } from "@/lib/constants";
import { formatDate, formatTime } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { extractCitationIds } from "./calendarHistory";
import { eventStatusInfo } from "./calendarUtils";

function eventWhen(event) {
  const datePart = formatDate(event.start, { weekday: true, year: true });
  const startTime = formatTime(event.start);
  if (!event.end) return `${datePart} · ${startTime} IST`;
  return `${datePart} · ${startTime}–${formatTime(event.end)} IST`;
}

function TimelineGroup({ icon: Icon, title, count, emptyText, children }) {
  return (
    <section aria-label={title}>
      <div className="flex items-center gap-2">
        <Icon size={16} aria-hidden="true" className="shrink-0 text-ink-subtle" />
        <h4 className="font-mono text-[11px] font-medium leading-4 text-ink-muted">
          {title}
        </h4>
        <span className="font-mono text-[11px] leading-4 text-ink-subtle tabular-nums">
          {count}
        </span>
      </div>
      {count > 0 ? (
        <ul className="relative ml-2 mt-2 space-y-3.5 border-l border-line pl-4">
          {children}
        </ul>
      ) : (
        <p className="ml-2 mt-2 border-l border-line pl-4 text-meta text-ink-muted">
          {emptyText}
        </p>
      )}
    </section>
  );
}

function TimelineItem({
  title,
  dateLabel,
  meta,
  sourceIds = [],
  badges = null,
  muted = false,
}) {
  return (
    <li className="relative">
      <span
        aria-hidden="true"
        className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-ink-subtle/40 ring-2 ring-surface"
      />
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-0.5">
        <p
          className={cn(
            "min-w-0 text-secondary font-medium text-ink",
            muted && "text-ink-subtle line-through",
          )}
        >
          {title}
        </p>
        {dateLabel ? (
          <span className="shrink-0 font-mono text-[11px] leading-5 text-ink-subtle">
            {dateLabel}
          </span>
        ) : null}
      </div>
      {meta ? <p className="mt-0.5 text-meta text-ink-muted">{meta}</p> : null}
      {badges ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">{badges}</div>
      ) : null}
      {sourceIds.length > 0 ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {sourceIds.map((id) => (
            <SourceChip key={id} id={id} />
          ))}
        </div>
      ) : null}
    </li>
  );
}

export function EventPanel({ event, briefing, history, quickSummary = [], onClose }) {
  if (!event) return null;
  const info = eventStatusInfo(event.status);
  const cancelled = event.status === "cancelled" || event.status === "declined";
  const linkedSourceIds = [
    ...new Set([event.event_id, ...(event.relatedIds ?? [])]),
  ].filter((id) => typeof id === "string" && id);

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-surface px-4 py-4 md:px-5">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-mono text-[11px] leading-4 text-ink-subtle">
            <span className="datum-mark" aria-hidden="true" />
            <span>Event · {event.event_id}</span>
          </p>
          <h2
            className={cn(
              "mt-1.5 break-words text-title-sm text-ink",
              cancelled && "text-ink-subtle line-through",
            )}
          >
            {event.title}
          </h2>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <StatusBadge label={info.label} tone={info.tone} />
            {event.sample ? (
              <SourceChip id="Sample" type="sample" sample interactive={false} />
            ) : null}
            {event.access === "ceo-only" ? <CeoOnlyBadge /> : null}
          </div>
        </div>
        <IconButton
          icon={X}
          label="Close event panel"
          variant="ghost"
          onClick={onClose}
        />
      </header>

      <div className="flex-1 space-y-5 px-4 py-4 md:px-5">
        <dl className="grid gap-2 text-secondary">
          <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-2">
            <dt className="text-ink-muted">When</dt>
            <dd className="text-ink">{eventWhen(event)}</dd>
          </div>
          <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-2">
            <dt className="text-ink-muted">Where</dt>
            <dd className="text-ink">{event.location || "Location not set"}</dd>
          </div>
          <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-2">
            <dt className="text-ink-muted">Organiser</dt>
            <dd className="text-ink">{event.organiser || "Not set"}</dd>
          </div>
          <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-2">
            <dt className="text-ink-muted">Attendees</dt>
            <dd className="text-ink">
              {event.attendees?.length ? event.attendees.join(", ") : "None listed"}
            </dd>
          </div>
        </dl>

        {event.notes ? (
          <p className="text-meta text-ink-muted">{event.notes}</p>
        ) : null}

        {briefing ? (
          <section aria-label="Briefing">
            <h3 className="mb-2 text-subheading text-ink">Briefing</h3>
            <AiBlock label="Sample AI briefing">
              <p className="text-subheading font-medium text-ink">{briefing.headline}</p>
              {(briefing.history ?? []).slice(0, 4).map((line, index) => (
                <p key={index} className="text-secondary text-ink">
                  <CitedText text={line} sourceIds={extractCitationIds(line)} />
                </p>
              ))}
            </AiBlock>
          </section>
        ) : (
          <section aria-label="Quick summary">
            <h3 className="mb-2 text-subheading text-ink">
              Quick summary (from records)
            </h3>
            <ul className="space-y-2.5">
              {quickSummary.map((line) => (
                <li key={line.id} className="text-secondary text-ink">
                  <p>{line.text}</p>
                  {line.sourceIds?.length ? (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {line.sourceIds.map((id) => (
                        <SourceChip key={id} id={id} />
                      ))}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="client-history-heading" className="space-y-4">
          <div>
            <h3 id="client-history-heading" className="text-subheading text-ink">
              Client history
            </h3>
            {history.client ? (
              <p className="mt-1 text-meta text-ink-muted">
                Up to {formatDate(history.cutoffDate)} · {history.client.name} records only
              </p>
            ) : null}
          </div>

          {!history.client ? (
            <p className="rounded-control border border-dashed border-line px-3 py-4 text-secondary text-ink-muted">
              No external client linked
            </p>
          ) : (
            <>
              <TimelineGroup
                icon={ClipboardList}
                title="Open tasks"
                count={history.openTasks.length}
                emptyText="No open tasks linked to this client."
              >
                {history.openTasks.map((task) => (
                  <TimelineItem
                    key={task.id}
                    title={task.title}
                    dateLabel={
                      task.dueDate
                        ? `due ${formatDate(task.dueDate, { year: false })}`
                        : "No date set"
                    }
                    meta={`${task.owner} · ${TASK_STATUS_LABELS[task.status] ?? task.status}`}
                    badges={<PriorityBadge level={task.priority} />}
                    sourceIds={task.sourceIds}
                  />
                ))}
              </TimelineGroup>

              <TimelineGroup
                icon={ListChecks}
                title="Commitments"
                count={history.commitments.length}
                emptyText="No curated commitments linked to this client up to 30 Nov 2026."
              >
                {history.commitments.map((commitment) => (
                  <TimelineItem
                    key={commitment.id}
                    title={commitment.text}
                    dateLabel={formatDate(commitment.date, { year: false })}
                    meta={`Briefing ${commitment.briefingId} · ${commitment.eventTitle}`}
                    sourceIds={commitment.sourceIds}
                  />
                ))}
              </TimelineGroup>

              <TimelineGroup
                icon={Mail}
                title="Mails"
                count={history.mails.length}
                emptyText="No mails linked to this client up to 30 Nov 2026."
              >
                {history.mails.map((mail) => (
                  <TimelineItem
                    key={mail.id}
                    title={mail.subject}
                    dateLabel={`${formatDate(mail.datetime, { year: false })} · ${formatTime(mail.datetime)}`}
                    meta={`From ${mail.from}`}
                    sourceIds={mail.sourceIds}
                  />
                ))}
              </TimelineGroup>

              <TimelineGroup
                icon={CalendarDays}
                title="Past meetings"
                count={history.pastMeetings.length}
                emptyText="No past meetings linked to this client up to 30 Nov 2026."
              >
                {history.pastMeetings.map((meeting) => {
                  const meetingInfo = eventStatusInfo(meeting.status);
                  const meetingCancelled =
                    meeting.status === "cancelled" || meeting.status === "declined";
                  return (
                    <TimelineItem
                      key={meeting.id}
                      title={meeting.title}
                      dateLabel={`${formatDate(meeting.start, { weekday: true, year: false })} · ${formatTime(meeting.start)}`}
                      meta={[meeting.location, meeting.organiser].filter(Boolean).join(" · ")}
                      muted={meetingCancelled}
                      badges={
                        meeting.status !== "confirmed" || meeting.sample ? (
                          <>
                            {meeting.status !== "confirmed" ? (
                              <StatusBadge label={meetingInfo.label} tone={meetingInfo.tone} />
                            ) : null}
                            {meeting.sample ? (
                              <SourceChip id="Sample" type="sample" sample interactive={false} />
                            ) : null}
                          </>
                        ) : null
                      }
                      sourceIds={meeting.sourceIds}
                    />
                  );
                })}
              </TimelineGroup>
            </>
          )}
        </section>

        <details className="rounded-control border border-line bg-canvas/25 px-3 py-1.5">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-meta font-medium text-ink-muted [&::-webkit-details-marker]:hidden">
            <span>Linked sources</span>
            <span className="flex items-center gap-2 font-mono text-[11px] text-ink-subtle">
              {linkedSourceIds.length}
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </summary>
          <div className="flex flex-wrap items-center gap-1.5 pb-2 pt-1">
            {linkedSourceIds.map((id) => (
              <SourceChip key={id} id={id} />
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
