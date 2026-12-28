import { DEMO_TODAY, TIMEZONE } from "./constants.js";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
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

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function pad(value) {
  return String(value).padStart(2, "0");
}

/**
 * Returns the IST calendar parts for a date-only string or an ISO timestamp.
 * Date-only values are anchored at noon IST so they never slip a day.
 */
export function getISTParts(value) {
  if (!value) {
    throw new Error("A date or datetime value is required.");
  }

  const date = DATE_ONLY.test(value)
    ? new Date(`${value}T12:00:00+05:30`)
    : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date value: ${value}`);
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const map = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  return {
    year,
    month,
    day,
    hour: Number(map.hour),
    minute: Number(map.minute),
    weekday,
  };
}

/** ISO date key (YYYY-MM-DD) in IST. Date-only inputs pass through unchanged. */
export function toISTDateKey(value) {
  if (typeof value === "string" && DATE_ONLY.test(value)) return value;
  const { year, month, day } = getISTParts(value);
  return `${year}-${pad(month)}-${pad(day)}`;
}

/**
 * Formats a date or timestamp as Indian English, e.g. "Mon 30 Nov 2026".
 * Options: weekday, year, longMonth, time.
 */
export function formatDate(
  value,
  { weekday = false, year = true, longMonth = false, time = false } = {},
) {
  const parts = getISTParts(value);
  const month = longMonth ? MONTHS_LONG[parts.month - 1] : MONTHS[parts.month - 1];
  const chunks = [];
  if (weekday) chunks.push(WEEKDAYS[parts.weekday]);
  chunks.push(String(parts.day));
  chunks.push(month);
  if (year) chunks.push(String(parts.year));
  let out = chunks.join(" ");
  if (time) out += ` · ${pad(parts.hour)}:${pad(parts.minute)} IST`;
  return out;
}

export function formatTime(value) {
  const { hour, minute } = getISTParts(value);
  return `${pad(hour)}:${pad(minute)}`;
}

export function formatDateTime(value) {
  return formatDate(value, { year: true, time: true });
}

/** e.g. "Mon 30 Nov 2026 · IST" */
export function formatDemoToday({ weekday = true, year = true } = {}) {
  return `${formatDate(DEMO_TODAY, { weekday, year })} · IST`;
}

function parseDateOnlyUTC(dateString) {
  if (!DATE_ONLY.test(dateString)) {
    throw new Error(`Expected a date-only string (YYYY-MM-DD): ${dateString}`);
  }
  const [year, month, day] = dateString.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** Whole days from `fromDate` to `toDate`. Positive when `toDate` is later. */
export function daysBetween(fromDate, toDate) {
  return Math.round(
    (parseDateOnlyUTC(toDate) - parseDateOnlyUTC(fromDate)) / 86400000,
  );
}

export function addDays(dateString, amount) {
  const next = new Date(parseDateOnlyUTC(dateString) + amount * 86400000);
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

export function compareDateKeys(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** Relative day label against the demo today. Never reads the system clock. */
export function formatRelativeDay(dateString, today = DEMO_TODAY) {
  const diff = daysBetween(today, dateString);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  const showYear = dateString.slice(0, 4) !== today.slice(0, 4);
  return formatDate(dateString, { weekday: false, year: showYear });
}

/** Monday of the week containing `dateString`. */
export function getWeekStart(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const offset = (weekday + 6) % 7;
  const monday = new Date(Date.UTC(year, month - 1, day - offset));
  return `${monday.getUTCFullYear()}-${pad(monday.getUTCMonth() + 1)}-${pad(monday.getUTCDate())}`;
}

/** Seven date keys, Monday to Sunday. */
export function getWeekDays(anchorDate) {
  const start = getWeekStart(anchorDate);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}
