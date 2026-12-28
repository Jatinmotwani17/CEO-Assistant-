#!/usr/bin/env node
/**
 * Assert-based self-check for Calendar views and client history.
 * Reads only frontend/src/data; never reads ground_truth/.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildClientAttribution,
  buildClientHistory,
  buildQuickSummary,
  extractCitationIds,
  findEventClient,
} from "../src/features/calendar/calendarHistory.js";
import { MEETING_EVENT } from "../src/lib/sourceTargets.js";
import {
  eventDateKey,
  eventTimePosition,
  getMonthGrid,
  layoutDayEvents,
  monthTitle,
  shiftMonth,
} from "../src/features/calendar/calendarUtils.js";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(scriptDir, "..", "src", "data");
const read = (file) => JSON.parse(fs.readFileSync(path.join(dataDir, file), "utf8"));

const calendarEvents = read("calendar.json");
const meetings = read("meetings.json");
const emails = read("emails.json");
const mailThreads = read("mailThreads.json");
const tasks = read("tasks.json");
const briefings = read("briefings.json");
const clients = read("clients.json");
const contacts = read("contacts.json");
const chats = read("chats.json");
const sms = read("sms.json");
const eventById = new Map(calendarEvents.map((event) => [event.event_id, event]));
const historyFor = (eventId) =>
  buildClientHistory({
    event: eventById.get(eventId),
    calendarEvents,
    meetings,
    emails,
    mailThreads,
    tasks,
    briefings,
    clients,
    contacts,
    cutoffDate: "2026-11-30",
  });

// --- date grid helpers
const grid = getMonthGrid("2026-11-30");
assert.equal(grid.length, 42);
assert.equal(grid[0], "2026-10-26");
assert.equal(grid[41], "2026-12-06");
assert.ok(grid.includes("2026-11-26") && grid.includes("2026-11-30"));
assert.equal(monthTitle("2026-11-30"), "November 2026");
assert.equal(shiftMonth("2026-11-30", 1), "2026-12-30");
assert.equal(shiftMonth("2026-01-31", 1), "2026-02-28");
assert.equal(eventDateKey(eventById.get("C036")), "2026-11-30");

const nov24 = calendarEvents.filter((event) => eventDateKey(event) === "2026-11-24");
const laidOut = layoutDayEvents(nov24);
const c021 = laidOut.find((item) => item.event.event_id === "C021");
const c022 = laidOut.find((item) => item.event.event_id === "C022");
assert.equal(c021.columnCount, 2);
assert.equal(c022.columnCount, 2);
assert.notEqual(c021.column, c022.column);
assert.equal(layoutDayEvents([eventById.get("C019")])[0].columnCount, 1);
const c032Pos = eventTimePosition(eventById.get("C032"));
assert.equal(c032Pos.top, 120);
assert.ok(c032Pos.height >= 24);

// --- client attribution: strict, never mixed
const attribution = buildClientAttribution({
  calendarEvents,
  meetings,
  emails,
  mailThreads,
  clients,
  contacts,
});
assert.equal(attribution.threadClient.get("T-VAJRA-QPR"), "vajra");
assert.equal(attribution.threadClient.get("T-BANK"), "deccan-bank");
assert.equal(attribution.threadClient.get("T-HARTMANN-PRICE"), "hartmann");
assert.equal(attribution.threadClient.get("T-HARTMANN-VISIT"), "hartmann");
assert.equal(attribution.threadClient.get("T-STEEL"), "suryadeep");
assert.equal(attribution.threadClient.get("T-KESTREL"), "kestrel");
assert.equal(attribution.threadClient.get("T-TATTVA"), "tattva-labs");
assert.equal(attribution.threadClient.get("T-FL2-PM"), null);
assert.equal(attribution.meetingClient.get("M2"), "vajra");
assert.equal(attribution.meetingClient.get("M7"), "hartmann");
assert.equal(attribution.meetingClient.get("M5"), "deccan-bank");
assert.equal(findEventClient(eventById.get("C036"), clients, contacts)?.id, "vajra");
assert.equal(findEventClient(eventById.get("C027"), clients, contacts)?.id, "vajra");
assert.equal(findEventClient(eventById.get("C019"), clients, contacts), null);
assert.equal(findEventClient(eventById.get("C034"), clients, contacts), null);
assert.equal(findEventClient(eventById.get("C032"), clients, contacts)?.id, "hartmann");

// --- C036 Sample meeting: Vajra real history only, up to 30 Nov
const c036 = historyFor("C036");
assert.equal(c036.client.id, "vajra");
assert.deepEqual(
  c036.pastMeetings.map((item) => item.id),
  ["C027", "C015", "C008", "C005", "C002"],
);
assert.ok(c036.pastMeetings.every((item) => item.start.slice(0, 10) <= "2026-11-30"));
assert.ok(c036.pastMeetings.every((item) => item.id !== "C036"));
assert.deepEqual(
  c036.mails.map((item) => item.id),
  ["E042", "E039", "E035", "E032", "E025", "E021", "E008", "E005", "E004"],
);
assert.ok(c036.mails.every((item) => item.datetime.slice(0, 10) <= "2026-11-30"));
assert.ok(c036.mails.every((item) => !["E044", "E045", "E027", "E028", "E033"].includes(item.id)));
assert.equal(c036.commitments.length, 3);
assert.ok(c036.commitments.every((item) => item.briefingId === "BG004"));
assert.ok(c036.commitments.every((item) => item.date.slice(0, 10) <= "2026-11-30"));
assert.ok(c036.commitments.every((item) => item.sourceIds.length > 0));
assert.ok(c036.commitments.some((item) => item.sourceIds.includes("E042")));
assert.deepEqual(
  c036.openTasks.map((item) => item.id),
  ["TK004", "TK003", "TK011"],
);
assert.ok(c036.openTasks.every((item) => item.status !== "done"));
assert.ok(!c036.openTasks.some((item) => item.id === "TK012"));

// --- C027: past meetings are earlier than C027; C036 future Sample meeting is not history
const c027 = historyFor("C027");
assert.equal(c027.client.id, "vajra");
assert.deepEqual(
  c027.pastMeetings.map((item) => item.id),
  ["C015", "C008", "C005", "C002"],
);
assert.ok(!c027.pastMeetings.some((item) => item.id === "C036"));
assert.equal(c027.mails.length, 9);
assert.equal(c027.commitments.length, 3);
assert.deepEqual(c027.openTasks.map((item) => item.id), ["TK004", "TK003", "TK011"]);

// --- internal events: no client timeline
for (const eventId of ["C019", "C034", "C033", "C029", "C001"]) {
  const history = historyFor(eventId);
  assert.equal(history.client, null, `${eventId} should have no client`);
  assert.deepEqual(history.pastMeetings, []);
  assert.deepEqual(history.mails, []);
  assert.deepEqual(history.commitments, []);
  assert.deepEqual(history.openTasks, []);
}

// --- C032 Hartmann: only Hartmann history, cut-off respected
const c032 = historyFor("C032");
assert.equal(c032.client.id, "hartmann");
assert.deepEqual(
  c032.pastMeetings.map((item) => item.id),
  ["C026", "C025", "C024", "C023", "C020"],
);
assert.ok(c032.mails.every((item) => ["E017", "E018", "E040", "E027", "E028", "E045"].includes(item.id)));
assert.ok(!c032.mails.some((item) => item.threadId === "T-VAJRA-QPR"));
assert.equal(c032.commitments.length, 2);
assert.ok(c032.commitments.every((item) => item.briefingId === "BG001"));
assert.deepEqual(c032.openTasks.map((item) => item.id), ["TK007", "TK001", "TK010"]);
assert.ok(!c032.openTasks.some((item) => item.id === "TK015"));

assert.deepEqual(extractCitationIds("Do this by 3 Dec 2026 (E042, C027)."), ["E042", "C027"]);
assert.deepEqual(extractCitationIds("Rs 4.20 Cr pending (RK_VAJRA_PAYMENT, DT_VAJRA_PAY)."), [
  "RK_VAJRA_PAYMENT",
  "DT_VAJRA_PAY",
]);

// --- event-to-meeting links: every M# only on its mapped event
for (const event of calendarEvents) {
  for (const id of event.relatedIds ?? []) {
    if (/^M\d+$/.test(id)) {
      assert.equal(MEETING_EVENT[id], event.event_id, `${event.event_id} links ${id} incorrectly`);
    }
  }
}
for (const [meetingId, eventId] of Object.entries(MEETING_EVENT)) {
  assert.ok((eventById.get(eventId)?.relatedIds ?? []).includes(meetingId), `${eventId} missing ${meetingId}`);
}
assert.ok(!(eventById.get("C008").relatedIds ?? []).includes("M2"));
assert.ok(!(eventById.get("C036").relatedIds ?? []).includes("M2"));

// --- C036 written Sample briefing
const c036Briefing = briefings.find((briefing) => briefing.eventId === "C036");
assert.ok(c036Briefing);
assert.equal(c036Briefing.label, "Sample");
const c036BriefingText = c036Briefing.history.join(" ");
assert.match(c036BriefingText, /Rs 4\.20 Cr/);
assert.match(c036BriefingText, /3 Dec 2026/);
assert.match(c036BriefingText, /7 Dec 2026/);
assert.match(c036BriefingText, /10 Dec/);
assert.equal(c036Briefing.history.length, 4);
assert.ok(c036Briefing.history.every((line) => extractCitationIds(line).length > 0));

// --- Quick summary (from records) for events without a written briefing
const quick = (eventId) =>
  buildQuickSummary({
    event: eventById.get(eventId),
    history: historyFor(eventId),
    emails,
    meetings,
    tasks,
    chats,
    sms,
  });
const c008Quick = quick("C008");
assert.ok(c008Quick.length > 0);
assert.ok(c008Quick.every((line) => (line.sourceIds ?? []).length > 0));
assert.ok(c008Quick.some((line) => line.text.startsWith("Open task:") && /Dr\. Anjali Menon/.test(line.text) && /due 3 Dec 2026/.test(line.text)));
assert.ok(c008Quick.some((line) => line.text.startsWith("Commitment:") && /3 Dec 2026/.test(line.text)));
assert.equal(c008Quick.filter((line) => line.text.startsWith("Mail:")).length, 3);
assert.ok(c008Quick.some((line) => line.text.startsWith("Last meeting:") && line.sourceIds.includes("C005")));
assert.ok(!c008Quick.some((line) => /sample ai/i.test(line.text)));

const c019Quick = quick("C019");
assert.equal(c019Quick.length, 1);
assert.match(c019Quick[0].text, /^Meeting recording: Weekly Operations Review/);
assert.deepEqual(c019Quick[0].sourceIds, ["M6"]);
const c033Quick = quick("C033");
assert.equal(c033Quick.length, 1);
assert.equal(c033Quick[0].text, "No records linked");
assert.deepEqual(c033Quick[0].sourceIds, []);

console.log(
  "Calendar check PASSED — month grid, overlap layout, strict client history and 30 Nov cutoff verified.",
);
