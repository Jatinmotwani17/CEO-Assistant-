"use client";

import { CeoOnlyBadge } from "@/components/ui/CeoOnlyBadge";
import { SourceChip } from "@/components/ui/SourceChip";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DEMO_TODAY } from "@/lib/constants";
import { formatDate, formatTime } from "@/lib/dates";
import { cn } from "@/lib/cn";
import {
  DAY_END_MIN,
  DAY_START_MIN,
  HOUR_HEIGHT,
  HOURS,
  TIME_GRID_HEIGHT,
  WEEKDAY_LABELS,
  eventFlagsPrefix,
  eventStatusInfo,
  eventToneClass,
  getMonthGrid,
  layoutDayEvents,
} from "./calendarUtils";

function eventAriaLabel(event) {
  const status = eventStatusInfo(event.status).label;
  const flags = [];
  if (event.sample) flags.push("Sample");
  if (event.access === "ceo-only") flags.push("CEO only");
  return `${formatDate(event.start, { weekday: true, year: true })} ${formatTime(event.start)}, ${event.title}, ${status}${flags.length ? `, ${flags.join(", ")}` : ""}`;
}

export function MonthView({
  anchorDate,
  eventsByDate,
  selectedEventId,
  onSelectDay,
  onShowDay,
  onOpenEvent,
}) {
  const gridDates = getMonthGrid(anchorDate);
  const anchorMonth = anchorDate.slice(0, 7);
  const selectedDayEvents = eventsByDate.get(anchorDate) ?? [];

  return (
    <div>
      <div className="grid grid-cols-7 border-b border-line bg-surface">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="px-1 py-2 text-center font-mono text-[11px] leading-4 text-ink-subtle"
          >
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-px bg-line">
        {gridDates.map((dateKey) => {
          const outside = dateKey.slice(0, 7) !== anchorMonth;
          const selected = dateKey === anchorDate;
          const isToday = dateKey === DEMO_TODAY;
          const dayEvents = eventsByDate.get(dateKey) ?? [];
          const dayNumber = Number(dateKey.slice(8, 10));
          const visibleChips = dayEvents.slice(0, 2);
          const hiddenCount = dayEvents.length - visibleChips.length;
          return (
            <div
              key={dateKey}
              className={cn(
                "flex min-h-[78px] flex-col bg-surface p-1 sm:p-1.5 xl:min-h-[126px]",
                outside && "bg-canvas/40",
                selected && "bg-surface-muted/60",
              )}
            >
              <button
                type="button"
                onClick={() => onSelectDay(dateKey)}
                aria-label={`Select ${formatDate(dateKey, { weekday: true, longMonth: true })}${dayEvents.length ? `, ${dayEvents.length} event${dayEvents.length === 1 ? "" : "s"}` : ""}`}
                aria-pressed={selected}
                className="flex w-full items-center justify-between gap-1 rounded-chip px-0.5 py-0.5 text-left"
              >
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-full text-meta font-medium tabular-nums",
                    isToday
                      ? "bg-accent text-white"
                      : outside
                        ? "text-ink-subtle"
                        : "text-ink",
                  )}
                >
                  {dayNumber}
                </span>
              </button>

              <div className="mt-1.5 flex flex-wrap gap-1 xl:hidden">
                {dayEvents.slice(0, 4).map((event) => (
                  <span
                    key={event.event_id}
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rounded-full",
                      event.status === "cancelled" || event.status === "declined"
                        ? "bg-line-strong"
                        : event.sample
                          ? "bg-accent"
                          : "bg-ink-subtle/60",
                    )}
                  />
                ))}
              </div>

              <div className="mt-1 hidden min-h-0 flex-1 flex-col gap-1 xl:flex">
                {visibleChips.map((event) => {
                  const cancelled =
                    event.status === "cancelled" || event.status === "declined";
                  return (
                    <button
                      key={event.event_id}
                      type="button"
                      data-event-id={event.event_id}
                      onClick={(clickEvent) => onOpenEvent(event, clickEvent.currentTarget)}
                      aria-label={eventAriaLabel(event)}
                      title={`${eventFlagsPrefix(event)}${event.title}`}
                      className={cn(
                        "truncate rounded-chip border px-1.5 py-0.5 text-left text-[10px] leading-4 transition-colors duration-150 hover:border-line-strong",
                        selectedEventId === event.event_id && "ring-1 ring-accent/40",
                        eventToneClass(event),
                        cancelled && "line-through",
                      )}
                    >
                      <span className="font-mono text-[10px] text-ink-subtle">
                        {formatTime(event.start)}
                      </span>{" "}
                      {eventFlagsPrefix(event)}
                      {event.title}
                    </button>
                  );
                })}
                {hiddenCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => onShowDay(dateKey)}
                    className="rounded-chip px-1.5 py-0.5 text-left text-[10px] font-medium leading-4 text-ink-muted hover:bg-surface-muted hover:text-ink"
                  >
                    +{hiddenCount} more
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-line p-4 xl:hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-subheading text-ink">
            {formatDate(anchorDate, { weekday: true, longMonth: true })}
          </h3>
          <span className="font-mono text-[11px] text-ink-subtle">
            {selectedDayEvents.length} event{selectedDayEvents.length === 1 ? "" : "s"}
          </span>
        </div>
        {selectedDayEvents.length === 0 ? (
          <p className="mt-2 text-secondary text-ink-muted">No events on this day.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {selectedDayEvents.map((event) => {
              const info = eventStatusInfo(event.status);
              const cancelled =
                event.status === "cancelled" || event.status === "declined";
              return (
                <li key={event.event_id}>
                  <button
                    type="button"
                    data-event-id={event.event_id}
                    onClick={(clickEvent) => onOpenEvent(event, clickEvent.currentTarget)}
                    aria-label={eventAriaLabel(event)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-control border px-3 py-2.5 text-left transition-colors duration-150 hover:border-line-strong",
                      eventToneClass(event),
                      selectedEventId === event.event_id && "ring-1 ring-accent/40",
                    )}
                  >
                    <span className="w-11 shrink-0 font-mono text-[11px] leading-5 text-ink-muted">
                      {formatTime(event.start)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-secondary font-medium text-ink",
                          cancelled && "text-ink-subtle line-through",
                        )}
                      >
                        {event.title}
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <StatusBadge label={info.label} tone={info.tone} />
                        {event.sample ? (
                          <SourceChip id="Sample" type="sample" sample interactive={false} />
                        ) : null}
                        {event.access === "ceo-only" ? <CeoOnlyBadge /> : null}
                      </span>
                      {event.location || event.organiser ? (
                        <span className="mt-1.5 block text-meta text-ink-muted">
                          {[event.location, event.organiser].filter(Boolean).join(" · ")}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function DayColumn({ day, events, selectedEventId, onOpenEvent }) {
  const positioned = layoutDayEvents(events);

  return (
    <div
      className="relative border-r border-line last:border-r-0"
      style={{ height: TIME_GRID_HEIGHT }}
    >
      {HOURS.map((hour) => (
        <div
          key={hour}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 border-t border-line/70"
          style={{
            top: ((hour * 60 - DAY_START_MIN) / 60) * HOUR_HEIGHT,
          }}
        />
      ))}

      {positioned.map((placed) => {
        const { event, startMin, endMin, column, columnCount } = placed;
        const top = ((Math.min(Math.max(startMin, DAY_START_MIN), DAY_END_MIN) - DAY_START_MIN) / 60) * HOUR_HEIGHT;
        const bottom = ((Math.min(Math.max(endMin, DAY_START_MIN), DAY_END_MIN) - DAY_START_MIN) / 60) * HOUR_HEIGHT;
        const height = Math.max(bottom - top, 24);
        const widthPct = 100 / columnCount;
        const info = eventStatusInfo(event.status);
        const cancelled = event.status === "cancelled" || event.status === "declined";
        return (
          <button
            key={event.event_id}
            type="button"
            data-event-id={event.event_id}
            onClick={(clickEvent) => onOpenEvent(event, clickEvent.currentTarget)}
            aria-label={eventAriaLabel(event)}
            title={`${eventFlagsPrefix(event)}${formatTime(event.start)} ${event.title}`}
            className={cn(
              "absolute z-10 overflow-hidden rounded-control border px-1.5 py-1 text-left transition-colors duration-150 hover:border-line-strong focus-visible:z-20",
              eventToneClass(event),
              selectedEventId === event.event_id && "ring-1 ring-accent/40",
            )}
            style={{
              top,
              height,
              left: `calc(${column * widthPct}% + 2px)`,
              width: `calc(${widthPct}% - 4px)`,
            }}
          >
            <span
              className={cn(
                "block truncate text-[11px] font-medium leading-4",
                cancelled && "line-through text-ink-subtle",
              )}
            >
              {eventFlagsPrefix(event)}
              {formatTime(event.start)} {event.title}
            </span>
            {height >= 44 ? (
              <span className="mt-0.5 block truncate font-mono text-[10px] leading-4 text-ink-subtle">
                {info.label}
                {event.location ? ` · ${event.location}` : ""}
              </span>
            ) : null}
          </button>
        );
      })}
      <span className="sr-only">{day}</span>
    </div>
  );
}

export function TimeGridView({
  days,
  eventsByDate,
  selectedEventId,
  onOpenEvent,
  onShowDay,
}) {
  const isWeek = days.length > 1;
  const templateColumns = `56px repeat(${days.length}, minmax(0, 1fr))`;

  return (
    <div className="overflow-x-auto">
      <div style={isWeek ? { minWidth: 820 } : undefined}>
        <div
          className="grid border-b border-line bg-surface"
          style={{ gridTemplateColumns: templateColumns }}
        >
          <div className="border-r border-line" />
          {days.map((day) => {
            const isToday = day === DEMO_TODAY;
            return (
              <button
                key={day}
                type="button"
                onClick={() => onShowDay(day)}
                aria-label={`Open day view for ${formatDate(day, { weekday: true, year: true })}`}
                className="flex flex-col items-center gap-0.5 border-r border-line px-1 py-2.5 text-center transition-colors duration-150 last:border-r-0 hover:bg-surface-muted/60"
              >
                <span
                  className={cn(
                    "truncate font-mono text-[11px] leading-4",
                    isToday ? "text-accent-strong" : "text-ink-muted",
                  )}
                >
                  {formatDate(day, { weekday: true, year: false })}
                </span>
                {isToday ? (
                  <span className="font-mono text-[10px] leading-4 text-accent-strong">
                    Today
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="grid" style={{ gridTemplateColumns: templateColumns }}>
          <div
            className="relative border-r border-line"
            style={{ height: TIME_GRID_HEIGHT }}
            aria-hidden="true"
          >
            {HOURS.map((hour) => (
              <div
                key={hour}
                className={cn(
                  "absolute right-1.5 font-mono text-[10px] leading-4 text-ink-subtle",
                  hour !== DAY_START_MIN / 60 && "-translate-y-1/2",
                )}
                style={{
                  top: ((hour * 60 - DAY_START_MIN) / 60) * HOUR_HEIGHT,
                }}
              >
                {String(hour).padStart(2, "0")}:00
              </div>
            ))}
          </div>

          {days.map((day) => (
            <DayColumn
              key={day}
              day={day}
              events={eventsByDate.get(day) ?? []}
              selectedEventId={selectedEventId}
              onOpenEvent={onOpenEvent}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
