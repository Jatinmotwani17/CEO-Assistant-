/**
 * Read-only workspace service for the Aravali CEO Assistant.
 *
 * Screens must read curated records through this module (or src/services)
 * rather than importing src/data directly. Everything here is filtered by the
 * visibility guard using the CEO context; curation in src/data is the first guard.
 *
 * Demo time is fixed in src/lib/constants.js (DEMO_TODAY). Nothing here reads
 * the system clock.
 */
import { canView, filterVisible } from "@/lib/visibility";
import { inferSourceType } from "@/lib/sources";

import companyRecord from "@/data/company.json";
import contactsData from "@/data/contacts.json";
import emailsData from "@/data/emails.json";
import meetingsData from "@/data/meetings.json";
import chatsData from "@/data/chats.json";
import smsData from "@/data/sms.json";
import callsData from "@/data/calls.json";
import calendarData from "@/data/calendar.json";
import tasksData from "@/data/tasks.json";
import mailThreadsData from "@/data/mailThreads.json";
import deadlinesData from "@/data/deadlines.json";
import risksData from "@/data/risks.json";
import briefingsData from "@/data/briefings.json";
import sopsData from "@/data/sops.json";
import competitorsData from "@/data/competitors.json";
import competitorUpdatesData from "@/data/competitorUpdates.json";
import plantProductionData from "@/data/plantDailyProduction.json";
import plantDieLifeData from "@/data/plantDieLife.json";
import plantPmScheduleData from "@/data/plantPmSchedule.json";
import plantReceivablesData from "@/data/plantReceivables.json";
import plantSteelPricesData from "@/data/plantSteelPrices.json";
import plantCustomerScheduleData from "@/data/plantCustomerSchedule.json";
import initiativesData from "@/data/initiatives.json";
import clientsData from "@/data/clients.json";

const CEO_CONTEXT = Object.freeze({ role: "ceo" });

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

function timestamp(value) {
  const parsed = Date.parse(value ?? "");
  return Number.isNaN(parsed) ? 0 : parsed;
}

function visibleRecords(records) {
  return filterVisible(records, CEO_CONTEXT).map((record) => deepFreeze(record));
}

function addUnique(list, value) {
  if (value && !list.includes(value)) list.push(value);
}

// ---------- curated, visibility-filtered collections ----------

const company = deepFreeze(companyRecord);

const contacts = visibleRecords(contactsData);

const emails = deepFreeze(
  [...visibleRecords(emailsData)].sort(
    (a, b) => timestamp(b.datetime) - timestamp(a.datetime) || a.email_id.localeCompare(b.email_id),
  ),
);

const meetings = deepFreeze(
  [...visibleRecords(meetingsData)].sort(
    (a, b) => timestamp(a.start) - timestamp(b.start) || a.meeting_id.localeCompare(b.meeting_id),
  ),
);

const chats = deepFreeze(
  visibleRecords(chatsData)
    .map((chat) => {
      const messages = chat.messages ?? [];
      return {
        ...chat,
        sourceId: chat.sourceId ?? `WA:${chat.chat_id}`,
        messageCount: messages.length,
        latestAt: messages.length > 0 ? messages[messages.length - 1].datetime : null,
      };
    })
    .sort(
      (a, b) =>
        timestamp(b.latestAt) - timestamp(a.latestAt) || a.chat_id.localeCompare(b.chat_id),
    ),
);

const sms = deepFreeze(
  [...visibleRecords(smsData)].sort(
    (a, b) => timestamp(b.datetime) - timestamp(a.datetime) || a.sms_id.localeCompare(b.sms_id),
  ),
);

const calls = deepFreeze(
  [...visibleRecords(callsData)].sort(
    (a, b) => timestamp(b.datetime) - timestamp(a.datetime) || a.call_id.localeCompare(b.call_id),
  ),
);

const calendar = deepFreeze(
  [...visibleRecords(calendarData)].sort(
    (a, b) => timestamp(a.start) - timestamp(b.start) || a.event_id.localeCompare(b.event_id),
  ),
);

const tasks = deepFreeze(
  [...visibleRecords(tasksData)].sort((a, b) => {
    const aDone = a.status === "done" ? 1 : 0;
    const bDone = b.status === "done" ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    return timestamp(a.dueDate) - timestamp(b.dueDate) || a.task_id.localeCompare(b.task_id);
  }),
);

const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };

const mailThreads = deepFreeze(
  [...visibleRecords(mailThreadsData)].sort(
    (a, b) =>
      (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9) ||
      String(a.dueDate ?? "").localeCompare(String(b.dueDate ?? "")) ||
      a.id.localeCompare(b.id),
  ),
);

const deadlines = deepFreeze([...visibleRecords(deadlinesData)]);

const risks = deepFreeze([...visibleRecords(risksData)]);

const briefings = deepFreeze([...visibleRecords(briefingsData)]);

const sops = deepFreeze(
  [...visibleRecords(sopsData)].sort((a, b) => a.id.localeCompare(b.id)),
);

const competitors = deepFreeze(
  [...visibleRecords(competitorsData)].sort((a, b) =>
    a.competitor_id.localeCompare(b.competitor_id),
  ),
);

const competitorUpdates = deepFreeze(
  [...visibleRecords(competitorUpdatesData)].sort(
    (a, b) =>
      timestamp(b.publishedAt) - timestamp(a.publishedAt) ||
      a.update_id.localeCompare(b.update_id),
  ),
);

const plantProduction = deepFreeze(visibleRecords(plantProductionData));
const plantDieLife = deepFreeze(visibleRecords(plantDieLifeData));
const plantPmSchedule = deepFreeze(visibleRecords(plantPmScheduleData));
const plantReceivables = deepFreeze(visibleRecords(plantReceivablesData));
const plantSteelPrices = deepFreeze(visibleRecords(plantSteelPricesData));
const plantCustomerSchedule = deepFreeze(visibleRecords(plantCustomerScheduleData));
const initiatives = deepFreeze(visibleRecords(initiativesData));
const clients = deepFreeze(visibleRecords(clientsData));

// ---------- derived email threads ----------

const threads = deepFreeze(
  (() => {
    const byThread = new Map();
    // Build chronological order so emailIds and subject start at the oldest message.
    const chronological = [...emails].sort(
      (a, b) => timestamp(a.datetime) - timestamp(b.datetime) || a.email_id.localeCompare(b.email_id),
    );
    for (const email of chronological) {
      let thread = byThread.get(email.thread_id);
      if (!thread) {
        thread = {
          thread_id: email.thread_id,
          subject: email.subject.replace(/^(re:\s*)+/i, ""),
          mailbox: email.mailbox,
          emailIds: [],
          emailCount: 0,
          earliestAt: email.datetime,
          latestAt: email.datetime,
          latestEmailId: email.email_id,
          participants: [],
          labels: [],
        };
        byThread.set(email.thread_id, thread);
      }
      thread.emailIds.push(email.email_id);
      thread.latestAt = email.datetime;
      thread.latestEmailId = email.email_id;
      addUnique(thread.participants, email.from?.name);
      for (const person of [...(email.to ?? []), ...(email.cc ?? [])]) {
        addUnique(thread.participants, person?.name);
      }
      for (const label of email.labels ?? []) addUnique(thread.labels, label);
    }
    return [...byThread.values()]
      .map((thread) => ({ ...thread, emailCount: thread.emailIds.length }))
      .sort(
        (a, b) =>
          timestamp(b.latestAt) - timestamp(a.latestAt) || a.thread_id.localeCompare(b.thread_id),
      );
  })(),
);

// ---------- sources index for SourceChip / evidence lookups ----------

const sourceIndex = new Map();
function registerSource(id, record) {
  if (typeof id === "string" && id && !sourceIndex.has(id)) sourceIndex.set(id, record);
}
registerSource(company.company_id, company);
for (const email of emails) registerSource(email.email_id, email);
for (const meeting of meetings) registerSource(meeting.meeting_id, meeting);
for (const chat of chats) {
  registerSource(chat.sourceId, chat);
}
for (const message of sms) registerSource(message.sms_id, message);
for (const call of calls) registerSource(call.call_id, call);
for (const event of calendar) registerSource(event.event_id, event);
for (const task of tasks) registerSource(task.task_id, task);
for (const thread of mailThreads) registerSource(thread.id, thread);
for (const deadline of deadlines) registerSource(deadline.id, deadline);
for (const risk of risks) registerSource(risk.id, risk);
for (const briefing of briefings) registerSource(briefing.id, briefing);
for (const sop of sops) registerSource(sop.id, sop);
for (const competitor of competitors) registerSource(competitor.competitor_id, competitor);
for (const update of competitorUpdates) registerSource(update.update_id, update);
for (const row of plantPmSchedule) registerSource(row.pm_id, row);
for (const row of plantDieLife) registerSource(row.die_id, row);
for (const row of [
  ...plantProduction,
  ...plantReceivables,
  ...plantSteelPrices,
  ...plantCustomerSchedule,
]) {
  registerSource(row.record_id, row);
}
deepFreeze(sourceIndex);

// ---------- read API: company and contacts ----------

export function getCompany() {
  return canView(company, CEO_CONTEXT) ? company : null;
}

export function getContacts() {
  return contacts.slice();
}

export function getContactByKey(key) {
  return contacts.find((contact) => contact.key === key) ?? null;
}

// ---------- read API: mail and threads ----------

export function getEmails(filters = {}) {
  const { threadId, label, mailbox, search } = filters ?? {};
  let result = emails;
  if (threadId) result = result.filter((email) => email.thread_id === threadId);
  if (label) result = result.filter((email) => (email.labels ?? []).includes(label));
  if (mailbox) result = result.filter((email) => email.mailbox === mailbox);
  if (search && search.trim()) {
    const query = search.trim().toLowerCase();
    result = result.filter((email) => {
      const text = [
        email.email_id,
        email.subject,
        email.body,
        email.from?.name,
        email.from?.email,
        ...(email.to ?? []).flatMap((person) => [person.name, person.email]),
        ...(email.cc ?? []).flatMap((person) => [person.name, person.email]),
        ...(email.labels ?? []),
        ...(email.attachments ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return text.includes(query);
    });
  }
  return result.slice();
}

export function getEmailById(emailId) {
  return emails.find((email) => email.email_id === emailId) ?? null;
}

export function getThreads() {
  return threads.slice();
}

export function getThreadById(threadId) {
  return threads.find((thread) => thread.thread_id === threadId) ?? null;
}

// ---------- read API: meetings, chats, SMS and calls ----------

export function getMeetings() {
  return meetings.slice();
}

export function getMeetingById(meetingId) {
  return meetings.find((meeting) => meeting.meeting_id === meetingId) ?? null;
}

export function getChats() {
  return chats.slice();
}

export function getChatById(chatIdOrSourceId) {
  const normalized = String(chatIdOrSourceId ?? "").replace(/^WA:/, "");
  return (
    chats.find(
      (chat) => chat.chat_id === normalized || chat.sourceId === chatIdOrSourceId,
    ) ?? null
  );
}

export function getSms() {
  return sms.slice();
}

export function getSmsById(smsId) {
  return sms.find((message) => message.sms_id === smsId) ?? null;
}

export function getCalls() {
  return calls.slice();
}

export function getCallById(callId) {
  return calls.find((call) => call.call_id === callId) ?? null;
}

// ---------- read API: calendar, tasks and competitors ----------

export function getCalendarEvents() {
  return calendar.slice();
}

export function getCalendarEventById(eventId) {
  return calendar.find((event) => event.event_id === eventId) ?? null;
}

export function getTasks(filters = {}) {
  const { status, ownerKey } = filters ?? {};
  let result = tasks;
  if (status) result = result.filter((task) => task.status === status);
  if (ownerKey) result = result.filter((task) => task.ownerKey === ownerKey);
  return result.slice();
}

export function getTaskById(taskId) {
  return tasks.find((task) => task.task_id === taskId) ?? null;
}

// ---------- read API: mail threads, deadlines, risks, briefings and SOPs ----------

export function getMailThreads(filters = {}) {
  const { needsCeoDecision, threadId } = filters ?? {};
  let result = mailThreads;
  if (typeof needsCeoDecision === "boolean") {
    result = result.filter(
      (thread) => Boolean(thread.needsCeoDecision) === needsCeoDecision,
    );
  }
  if (threadId) result = result.filter((thread) => thread.threadId === threadId);
  return result.slice();
}

export function getMailThreadById(idOrThreadId) {
  return (
    mailThreads.find(
      (thread) => thread.id === idOrThreadId || thread.threadId === idOrThreadId,
    ) ?? null
  );
}

export function getDeadlines(filters = {}) {
  const { date } = filters ?? {};
  return (date ? deadlines.filter((deadline) => deadline.date === date) : deadlines).slice();
}

export function getDeadlineById(deadlineId) {
  return deadlines.find((deadline) => deadline.id === deadlineId) ?? null;
}

export function getRisks(filters = {}) {
  const { severity, category } = filters ?? {};
  let result = risks;
  if (severity) result = result.filter((risk) => risk.severity === severity);
  if (category) result = result.filter((risk) => risk.category === category);
  return result.slice();
}

export function getRiskById(riskId) {
  return risks.find((risk) => risk.id === riskId) ?? null;
}

export function getBriefings() {
  return briefings.slice();
}

export function getBriefingById(briefingId) {
  return briefings.find((briefing) => briefing.id === briefingId) ?? null;
}

export function getBriefingByEventId(eventId) {
  return briefings.find((briefing) => briefing.eventId === eventId) ?? null;
}

export function getSops(filters = {}) {
  const { status } = filters ?? {};
  return (status ? sops.filter((sop) => sop.status === status) : sops).slice();
}

export function getSopById(sopId) {
  return sops.find((sop) => sop.id === sopId) ?? null;
}

export function getCompetitors() {
  return competitors.slice();
}

export function getCompetitorById(competitorId) {
  return competitors.find((competitor) => competitor.competitor_id === competitorId) ?? null;
}

export function getCompetitorUpdates(filters = {}) {
  const { competitorId } = filters ?? {};
  return (
    competitorId
      ? competitorUpdates.filter((update) => update.competitor_id === competitorId)
      : competitorUpdates
  ).slice();
}

export function getCompetitorUpdateById(updateId) {
  return competitorUpdates.find((update) => update.update_id === updateId) ?? null;
}

// ---------- read API: plant tables ----------

export function getPlantProduction() {
  return plantProduction.slice();
}

export function getPlantDieLife() {
  return plantDieLife.slice();
}

export function getPlantPmSchedule() {
  return plantPmSchedule.slice();
}

export function getPlantReceivables() {
  return plantReceivables.slice();
}

export function getPlantSteelPrices() {
  return plantSteelPrices.slice();
}

export function getPlantCustomerSchedule() {
  return plantCustomerSchedule.slice();
}

export function getPlantData() {
  return {
    production: getPlantProduction(),
    dieLife: getPlantDieLife(),
    pmSchedule: getPlantPmSchedule(),
    receivables: getPlantReceivables(),
    steelPrices: getPlantSteelPrices(),
    customerSchedule: getPlantCustomerSchedule(),
  };
}

// ---------- read API: curated initiatives and clients ----------

export function getInitiatives() {
  return initiatives.slice();
}

export function getClients() {
  return clients.slice();
}

// ---------- read API: source lookup ----------

/**
 * Resolve a source ID (E045, M7, C027, S019, WA:dm_sunita, TK006, CMP-03,
 * CU05, PM-..., ...) to its curated record, or null when unknown/hidden.
 */
export function getSourceById(sourceId) {
  const record = sourceIndex.get(sourceId) ?? null;
  if (!record || !canView(record, CEO_CONTEXT)) return null;
  return record;
}

export function getSourceType(sourceId) {
  return inferSourceType(sourceId);
}
