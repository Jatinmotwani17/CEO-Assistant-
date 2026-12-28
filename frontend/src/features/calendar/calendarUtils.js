import { addDays, getWeekStart } from "../../lib/dates.js";

export const CALENDAR_VIEW_OPTIONS = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
  { value: "day", label: "Day" },
];

export const DAY_START_MIN = 6 * 60;
export const DAY_END_MIN = 22 * 60;
export const HOUR_HEIGHT = 40;
export const TIME_GRID_HEIGHT = ((DAY_END_MIN - DAY_START_MIN) / 60) * HOUR_HEIGHT;
export const HOURS = Array.from(
  { length: (DAY_END_MIN - DAY_START_MIN) / 60 + 1 },
  (_, index) => DAY_START_MIN / 60 + index,
);
export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function pad(value) {
  return String(value).padStart(2, "0");
}

export function monthTitle(dateKey) {
  const [year, month] = String(dateKey ?? "").split("-").map(Number);
  if (!year || !month) return "";
  return `${MONTHS_LONG[month - 1] ?? month} ${year}`;
}

export function shiftMonth(dateKey, amount) {
  const [year, month, day] = String(dateKey ?? "").split("-").map(Number);
  const targetIndex = month - 1 + amount;
  const targetYear = year + Math.floor(targetIndex / 12);
  const targetMonth = ((targetIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return `${targetYear}-${pad(targetMonth + 1)}-${pad(Math.min(day, lastDay))}`;
}

/** Six Monday-first weeks (42 date keys) covering the anchor month. */
export function getMonthGrid(anchorDate) {
  const firstOfMonth = `${String(anchorDate).slice(0, 7)}-01`;
  const start = getWeekStart(firstOfMonth);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export function eventDateKey(event) {
  return String(event?.start ?? "").slice(0, 10);
}

export function eventStartMinutes(iso) {
  const match = /T(\d{2}):(\d{2})/.exec(String(iso ?? ""));
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function eventEndMinutes(event) {
  const start = eventStartMinutes(event?.start);
  const end = eventStartMinutes(event?.end);
  if (start === null) return null;
  if (end === null) return start + 30;
  return end > start ? end : start + 30;
}

/**
 * Assign overlapping events to side-by-side columns within a day.
 * `columnCount` is the number of columns in the event's overlap group.
 */
export function layoutDayEvents(events = []) {
  const prepared = events
    .map((event) => {
      const startMin = eventStartMinutes(event.start);
      if (startMin === null) return null;
      const rawEnd = eventEndMinutes(event);
      return {
        event,
        startMin,
        endMin: rawEnd,
        column: 0,
        columnCount: 1,
      };
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        a.startMin - b.startMin ||
        a.endMin - b.endMin ||
        String(a.event.title ?? "").localeCompare(String(b.event.title ?? "")),
    );

  for (let index = 0; index < prepared.length; index += 1) {
    const current = prepared[index];
    let column = 0;
    while (
      prepared
        .slice(0, index)
        .some(
          (other) =>
            other.column === column &&
            other.startMin < current.endMin &&
            other.endMin > current.startMin,
        )
    ) {
      column += 1;
    }
    current.column = column;
  }

  for (const current of prepared) {
    const overlapping = prepared.filter(
      (other) =>
        other !== current &&
        other.startMin < current.endMin &&
        other.endMin > current.startMin,
    );
    current.columnCount =
      Math.max(current.column, ...overlapping.map((other) => other.column)) + 1;
  }

  return prepared;
}

export function eventStatusInfo(status) {
  switch (status) {
    case "cancelled":
      return { label: "Cancelled", tone: "critical" };
    case "rescheduled":
      return { label: "Rescheduled", tone: "medium" };
    case "delegated":
      return { label: "Delegated", tone: "accent" };
    case "declined":
      return { label: "Declined", tone: "neutral" };
    default:
      return { label: "Confirmed", tone: "low" };
  }
}

export function eventToneClass(event) {
  const status = String(event?.status ?? "confirmed").toLowerCase();
  if (status === "cancelled" || status === "declined") {
    return "border-line bg-surface-muted/40 text-ink-subtle";
  }
  if (event?.sample === true) {
    return "border-dashed border-accent/60 bg-accent-subtle text-ink";
  }
  if (status === "rescheduled") {
    return "border-medium-line bg-medium-bg text-ink";
  }
  if (status === "delegated") {
    return "border-accent/40 bg-accent-subtle text-ink";
  }
  if (event?.category === "travel") {
    return "border-line bg-canvas text-ink-muted";
  }
  if (event?.category === "industry") {
    return "border-line bg-surface-muted/40 text-ink";
  }
  return "border-line bg-surface text-ink";
}

export function eventFlagsPrefix(event) {
  const parts = [];
  if (event?.sample === true) parts.push("Sample");
  if (event?.access === "ceo-only") parts.push("CEO only");
  return parts.length ? `${parts.join(" · ")} · ` : "";
}

export function eventTimePosition(event) {
  const startMin = eventStartMinutes(event.start);
  if (startMin === null) return null;
  const endMin = eventEndMinutes(event);
  const clampedStart = Math.min(Math.max(startMin, DAY_START_MIN), DAY_END_MIN);
  const clampedEnd = Math.min(Math.max(endMin, DAY_START_MIN), DAY_END_MIN);
  const top = ((clampedStart - DAY_START_MIN) / 60) * HOUR_HEIGHT;
  const rawHeight = ((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT;
  return {
    top,
    height: Math.max(rawHeight, 24),
    startMin,
    endMin,
  };
}
