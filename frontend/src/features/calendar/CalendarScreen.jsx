"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { IconButton } from "@/components/ui/IconButton";
import { LoadingState } from "@/components/ui/LoadingState";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useWorkspace } from "@/features/workspace/WorkspaceProvider";
import {
  getBriefingByEventId,
  getBriefings,
  getCalendarEvents,
  getChats,
  getClients,
  getContacts,
  getEmails,
  getMailThreads,
  getMeetings,
  getSms,
} from "@/services";
import { DEMO_TODAY } from "@/lib/constants";
import { addDays, formatDate, getWeekDays, toISTDateKey } from "@/lib/dates";
import { buildClientHistory, buildQuickSummary } from "./calendarHistory";
import {
  CALENDAR_VIEW_OPTIONS,
  eventDateKey,
  monthTitle,
  shiftMonth,
} from "./calendarUtils";
import { MonthView, TimeGridView } from "./CalendarViews";
import { EventPanel } from "./EventPanel";

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

function parseDateKey(value) {
  if (!DATE_KEY.test(String(value ?? ""))) return null;
  return Number.isNaN(Date.parse(`${value}T12:00:00+05:30`)) ? null : value;
}

function groupEventsByDate(events) {
  const map = new Map();
  for (const event of events) {
    const key = eventDateKey(event);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(event);
  }
  for (const list of map.values()) {
    list.sort(
      (a, b) =>
        String(a.start ?? "").localeCompare(String(b.start ?? "")) ||
        String(a.title ?? "").localeCompare(String(b.title ?? "")),
    );
  }
  return map;
}

export function CalendarScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { tasks, mailBadgeCount, tasksBadgeCount } = useWorkspace();
  const [loading, setLoading] = useState(true);
  const openerRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 250);
    return () => window.clearTimeout(timer);
  }, []);

  const calendarEvents = getCalendarEvents();
  const meetings = getMeetings();
  const emails = getEmails();
  const mailThreads = getMailThreads();
  const briefings = getBriefings();
  const clients = getClients();
  const contacts = getContacts();
  const chats = getChats();
  const sms = getSms();

  const viewParam = searchParams.get("view");
  const view = viewParam === "week" || viewParam === "day" ? viewParam : "month";
  const dateParam = parseDateKey(searchParams.get("date") ?? "");
  const eventParam = searchParams.get("event") ?? "";
  const selectedEvent = eventParam
    ? calendarEvents.find((event) => event.event_id === eventParam) ?? null
    : null;
  const anchorDate =
    dateParam ?? (selectedEvent ? toISTDateKey(selectedEvent.start) : DEMO_TODAY);
  const invalidEvent = Boolean(eventParam && !selectedEvent);
  const eventsByDate = groupEventsByDate(calendarEvents);
  const weekDays = getWeekDays(anchorDate);

  const selectedHistory = selectedEvent
    ? buildClientHistory({
        event: selectedEvent,
        calendarEvents,
        meetings,
        emails,
        mailThreads,
        tasks,
        briefings,
        clients,
        contacts,
        cutoffDate: DEMO_TODAY,
      })
    : null;
  const selectedBriefing = selectedEvent
    ? getBriefingByEventId(selectedEvent.event_id)
    : null;
  const selectedQuickSummary =
    selectedEvent && !selectedBriefing && selectedHistory
      ? buildQuickSummary({
          event: selectedEvent,
          history: selectedHistory,
          emails,
          meetings,
          tasks,
          chats,
          sms,
        })
      : [];

  function updateUrl({
    view: nextView = view,
    date: nextDate = anchorDate,
    event: nextEvent = selectedEvent?.event_id ?? null,
  } = {}) {
    const next = new URLSearchParams(searchParams.toString());
    next.set("view", nextView);
    next.set("date", nextDate);
    if (nextEvent) next.set("event", nextEvent);
    else next.delete("event");
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  }

  function openEvent(event, triggerEl) {
    openerRef.current =
      triggerEl ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    updateUrl({ view, date: eventDateKey(event), event: event.event_id });
  }

  function closeEvent() {
    openerRef.current = openerRef.current ?? null;
    updateUrl({ view, date: anchorDate, event: null });
    const opener = openerRef.current;
    window.requestAnimationFrame(() => {
      if (opener && document.contains(opener)) opener.focus();
    });
  }

  function shiftRange(direction) {
    openerRef.current = null;
    const nextDate =
      view === "month"
        ? shiftMonth(anchorDate, direction)
        : addDays(anchorDate, view === "week" ? direction * 7 : direction);
    updateUrl({ view, date: nextDate, event: null });
  }

  function goToday() {
    openerRef.current = null;
    updateUrl({ view, date: DEMO_TODAY, event: null });
  }

  function changeView(nextView) {
    updateUrl({
      view: nextView,
      date: anchorDate,
      event: selectedEvent?.event_id ?? null,
    });
  }

  function selectDay(dateKey) {
    updateUrl({ view, date: dateKey, event: null });
  }

  function showDay(dateKey) {
    updateUrl({ view: "day", date: dateKey, event: null });
  }

  if (loading) {
    return (
      <AppShell badges={{ mail: mailBadgeCount, tasks: tasksBadgeCount }}>
        <div className="space-y-6">
          <PageHeader
            eyebrow="CEO desk · Calendar"
            title="Calendar & Meetings"
            description="Month, week and day views with linked client history for the CEO desk."
          />
          <LoadingState variant="list" rows={5} label="Loading calendar" />
        </div>
      </AppShell>
    );
  }

  let rangeTitle;
  if (view === "month") {
    rangeTitle = monthTitle(anchorDate);
  } else if (view === "week") {
    rangeTitle = `${formatDate(weekDays[0], { weekday: true, year: false })} – ${formatDate(weekDays[6], { weekday: true, year: true })}`;
  } else {
    rangeTitle = formatDate(anchorDate, { weekday: true, longMonth: true, year: true });
  }

  return (
    <AppShell badges={{ mail: mailBadgeCount, tasks: tasksBadgeCount }}>
      <div className="space-y-5 md:space-y-6">
        <PageHeader
          eyebrow="CEO desk · Calendar"
          title="Calendar & Meetings"
          description="Month, week and day views; click an event for its briefing, sources and client history. Demo today is Mon 30 Nov 2026 IST."
        />

        {invalidEvent ? (
          <ErrorState
            title="Event not found"
            description={`No curated calendar event matches "${eventParam}".`}
            onRetry={() => updateUrl({ event: null })}
            retryLabel="Clear event"
          />
        ) : null}

        <section
          aria-label="Calendar"
          className="overflow-hidden rounded-card border border-line bg-surface"
        >
          <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center md:justify-between md:px-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={goToday}>
                Today
              </Button>
              <div className="inline-flex items-center gap-1.5">
                <IconButton
                  icon={ChevronLeft}
                  label="Previous period"
                  variant="secondary"
                  onClick={() => shiftRange(-1)}
                />
                <IconButton
                  icon={ChevronRight}
                  label="Next period"
                  variant="secondary"
                  onClick={() => shiftRange(1)}
                />
              </div>
              <h2 className="text-heading text-ink">{rangeTitle}</h2>
            </div>
            <SegmentedControl
              ariaLabel="Calendar view"
              options={CALENDAR_VIEW_OPTIONS}
              value={view}
              onChange={changeView}
              className="self-start md:self-auto"
            />
          </div>

          {view === "month" ? (
            <MonthView
              anchorDate={anchorDate}
              eventsByDate={eventsByDate}
              selectedEventId={selectedEvent?.event_id ?? null}
              onSelectDay={selectDay}
              onShowDay={showDay}
              onOpenEvent={openEvent}
            />
          ) : (
            <TimeGridView
              days={view === "week" ? weekDays : [anchorDate]}
              eventsByDate={eventsByDate}
              selectedEventId={selectedEvent?.event_id ?? null}
              onOpenEvent={openEvent}
              onShowDay={showDay}
            />
          )}
        </section>
      </div>

      <Dialog
        open={Boolean(selectedEvent)}
        onClose={closeEvent}
        variant="drawer-calendar"
        showHeader={false}
        ariaLabel={
          selectedEvent ? `Event details: ${selectedEvent.title}` : "Event details"
        }
        bodyClassName="p-0"
      >
        {selectedEvent ? (
          <EventPanel
            event={selectedEvent}
            briefing={selectedBriefing}
            history={selectedHistory}
            quickSummary={selectedQuickSummary}
            onClose={closeEvent}
          />
        ) : null}
      </Dialog>
    </AppShell>
  );
}
