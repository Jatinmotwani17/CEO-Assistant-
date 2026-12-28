/**
 * API-backed workspace service.
 *
 * Reads are hydrated once from GET /api/v1/bootstrap (hydrateWorkspaceData)
 * and then served through the same synchronous selector names the screens
 * already use. All writes call /api/v1 mutation endpoints with the session
 * cookie and CSRF header. No business JSON is imported into browser code.
 */
import { configureRuntime } from "../lib/constants.js";
import { inferSourceType } from "@/lib/sources";
import { apiFetch, clearCsrfToken, setCsrfToken } from "./api";

export { setUnauthorizedHandler } from "./api";

function emptyCache() {
  return {
    company: null,
    contacts: [],
    clients: [],
    emails: [],
    threads: [],
    mailThreads: [],
    meetings: [],
    chats: [],
    sms: [],
    calls: [],
    calendar: [],
    tasks: [],
    deadlines: [],
    risks: [],
    briefings: [],
    sops: [],
    competitors: [],
    competitorUpdates: [],
    initiatives: [],
    plantProduction: [],
    plantDieLife: [],
    plantPmSchedule: [],
    plantReceivables: [],
    plantSteelPrices: [],
    plantCustomerSchedule: [],
    sourceIndex: new Map(),
  };
}

let cache = emptyCache();

function registerSource(map, id, record) {
  if (typeof id === "string" && id && record && !map.has(id)) map.set(id, record);
}

function buildCache(data) {
  const next = emptyCache();
  next.contacts = data.contacts ?? [];
  next.clients = data.clients ?? [];
  next.emails = data.emails ?? [];
  next.threads = data.threads ?? [];
  next.mailThreads = data.mailThreads ?? [];
  next.meetings = data.meetings ?? [];
  next.chats = data.chats ?? [];
  next.sms = data.sms ?? [];
  next.calls = data.calls ?? [];
  next.calendar = data.calendarEvents ?? [];
  next.tasks = data.tasks ?? [];
  next.deadlines = data.deadlines ?? [];
  next.risks = data.risks ?? [];
  next.briefings = data.briefings ?? [];
  next.sops = data.sops ?? [];
  next.competitors = data.competitors ?? [];
  next.competitorUpdates = data.competitorUpdates ?? [];
  next.initiatives = data.initiatives ?? [];
  next.plantProduction = data.plant?.production ?? [];
  next.plantDieLife = data.plant?.dieLife ?? [];
  next.plantPmSchedule = data.plant?.pmSchedule ?? [];
  next.plantReceivables = data.plant?.receivables ?? [];
  next.plantSteelPrices = data.plant?.steelPrices ?? [];
  next.plantCustomerSchedule = data.plant?.customerSchedule ?? [];

  const index = next.sourceIndex;
  next.company = data.company ?? null;
  if (next.company) registerSource(index, next.company.company_id, next.company);
  for (const email of next.emails) registerSource(index, email.email_id, email);
  for (const meeting of next.meetings) registerSource(index, meeting.meeting_id, meeting);
  for (const chat of next.chats) registerSource(index, chat.sourceId, chat);
  for (const message of next.sms) registerSource(index, message.sms_id, message);
  for (const call of next.calls) registerSource(index, call.call_id, call);
  for (const event of next.calendar) registerSource(index, event.event_id, event);
  for (const task of next.tasks) registerSource(index, task.task_id, task);
  for (const thread of next.mailThreads) registerSource(index, thread.id, thread);
  for (const deadline of next.deadlines) registerSource(index, deadline.id, deadline);
  for (const risk of next.risks) registerSource(index, risk.id, risk);
  for (const briefing of next.briefings) registerSource(index, briefing.id, briefing);
  for (const sop of next.sops) registerSource(index, sop.id, sop);
  for (const competitor of next.competitors) {
    registerSource(index, competitor.competitor_id, competitor);
  }
  for (const update of next.competitorUpdates) {
    registerSource(index, update.update_id, update);
  }
  for (const row of next.plantPmSchedule) registerSource(index, row.pm_id, row);
  for (const row of next.plantDieLife) registerSource(index, row.die_id, row);
  for (const row of [
    ...next.plantProduction,
    ...next.plantReceivables,
    ...next.plantSteelPrices,
    ...next.plantCustomerSchedule,
  ]) {
    registerSource(index, row.record_id, row);
  }
  return next;
}

// ---------- auth + hydration ----------

export async function hydrateWorkspaceData() {
  const data = await apiFetch("/bootstrap");
  setCsrfToken(data.csrf_token);
  configureRuntime({
    demoToday: data.meta?.demo_today,
    timezone: data.meta?.timezone,
  });
  cache = buildCache(data);
  return {
    user: data.user,
    csrfToken: data.csrf_token,
    demoToday: data.meta?.demo_today,
  };
}

export async function loginWithPassword(email, password) {
  const data = await apiFetch("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  setCsrfToken(data.csrf_token);
  configureRuntime({ demoToday: data.demo_today });
  return data;
}

export async function getCurrentSession() {
  const data = await apiFetch("/auth/session");
  setCsrfToken(data.csrf_token);
  configureRuntime({ demoToday: data.demo_today });
  return data;
}

export function resetWorkspaceCache() {
  clearCsrfToken();
  cache = emptyCache();
}

export async function logoutSession() {
  try {
    await apiFetch("/auth/logout", { method: "POST" });
  } finally {
    resetWorkspaceCache();
  }
}

// ---------- saved-action API calls ----------

export async function saveReplyText(threadRef, text) {
  return apiFetch(`/mail-threads/${encodeURIComponent(threadRef)}/reply`, {
    method: "PATCH",
    body: { text },
  });
}

export async function approveReplyRequest(threadRef) {
  return apiFetch(`/mail-threads/${encodeURIComponent(threadRef)}/reply/approve`, {
    method: "POST",
  });
}

export async function createTaskRequest(payload) {
  return apiFetch("/tasks", { method: "POST", body: payload });
}

export async function updateTaskStatusRequest(taskId, status) {
  return apiFetch(`/tasks/${encodeURIComponent(taskId)}/status`, {
    method: "PATCH",
    body: { status },
  });
}

/** Keep cached selectors consistent after browser-context mutations. */
export function cacheTask(task) {
  if (!task) return;
  cache.tasks = cache.tasks.some((item) => item.task_id === task.task_id)
    ? cache.tasks.map((item) => (item.task_id === task.task_id ? task : item))
    : [...cache.tasks, task];
  registerSource(cache.sourceIndex, task.task_id, task);
}

export function cacheMailThread(thread) {
  if (!thread) return;
  cache.mailThreads = cache.mailThreads.map((item) =>
    item.id === thread.id ? { ...item, ...thread } : item,
  );
  registerSource(cache.sourceIndex, thread.id, thread);
}

// ---------- read API (same names/signatures as before) ----------

export function getCompany() {
  return cache.company;
}

export function getContacts() {
  return cache.contacts.slice();
}

export function getContactByKey(key) {
  return cache.contacts.find((contact) => contact.key === key) ?? null;
}

export function getEmails(filters = {}) {
  const { threadId, label, mailbox, search } = filters ?? {};
  let result = cache.emails;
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
  return cache.emails.find((email) => email.email_id === emailId) ?? null;
}

export function getThreads() {
  return cache.threads.slice();
}

export function getThreadById(threadId) {
  return cache.threads.find((thread) => thread.thread_id === threadId) ?? null;
}

export function getMeetings() {
  return cache.meetings.slice();
}

export function getMeetingById(meetingId) {
  return cache.meetings.find((meeting) => meeting.meeting_id === meetingId) ?? null;
}

export function getChats() {
  return cache.chats.slice();
}

export function getChatById(chatIdOrSourceId) {
  const normalized = String(chatIdOrSourceId ?? "").replace(/^WA:/, "");
  return (
    cache.chats.find(
      (chat) => chat.chat_id === normalized || chat.sourceId === chatIdOrSourceId,
    ) ?? null
  );
}

export function getSms() {
  return cache.sms.slice();
}

export function getSmsById(smsId) {
  return cache.sms.find((message) => message.sms_id === smsId) ?? null;
}

export function getCalls() {
  return cache.calls.slice();
}

export function getCallById(callId) {
  return cache.calls.find((call) => call.call_id === callId) ?? null;
}

export function getCalendarEvents() {
  return cache.calendar.slice();
}

export function getCalendarEventById(eventId) {
  return cache.calendar.find((event) => event.event_id === eventId) ?? null;
}

export function getTasks(filters = {}) {
  const { status, ownerKey } = filters ?? {};
  let result = cache.tasks;
  if (status) result = result.filter((task) => task.status === status);
  if (ownerKey) result = result.filter((task) => task.ownerKey === ownerKey);
  return result.slice();
}

export function getTaskById(taskId) {
  return cache.tasks.find((task) => task.task_id === taskId) ?? null;
}

export function getMailThreads(filters = {}) {
  const { needsCeoDecision, threadId } = filters ?? {};
  let result = cache.mailThreads;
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
    cache.mailThreads.find(
      (thread) => thread.id === idOrThreadId || thread.threadId === idOrThreadId,
    ) ?? null
  );
}

export function getDeadlines(filters = {}) {
  const { date } = filters ?? {};
  return (
    date ? cache.deadlines.filter((deadline) => deadline.date === date) : cache.deadlines
  ).slice();
}

export function getDeadlineById(deadlineId) {
  return cache.deadlines.find((deadline) => deadline.id === deadlineId) ?? null;
}

export function getRisks(filters = {}) {
  const { severity, category } = filters ?? {};
  let result = cache.risks;
  if (severity) result = result.filter((risk) => risk.severity === severity);
  if (category) result = result.filter((risk) => risk.category === category);
  return result.slice();
}

export function getRiskById(riskId) {
  return cache.risks.find((risk) => risk.id === riskId) ?? null;
}

export function getBriefings() {
  return cache.briefings.slice();
}

export function getBriefingById(briefingId) {
  return cache.briefings.find((briefing) => briefing.id === briefingId) ?? null;
}

export function getBriefingByEventId(eventId) {
  return cache.briefings.find((briefing) => briefing.eventId === eventId) ?? null;
}

export function getSops(filters = {}) {
  const { status } = filters ?? {};
  return (
    status ? cache.sops.filter((sop) => sop.status === status) : cache.sops
  ).slice();
}

export function getSopById(sopId) {
  return cache.sops.find((sop) => sop.id === sopId) ?? null;
}

export function getCompetitors() {
  return cache.competitors.slice();
}

export function getCompetitorById(competitorId) {
  return cache.competitors.find((item) => item.competitor_id === competitorId) ?? null;
}

export function getCompetitorUpdates(filters = {}) {
  const { competitorId } = filters ?? {};
  return (
    competitorId
      ? cache.competitorUpdates.filter((update) => update.competitor_id === competitorId)
      : cache.competitorUpdates
  ).slice();
}

export function getCompetitorUpdateById(updateId) {
  return cache.competitorUpdates.find((update) => update.update_id === updateId) ?? null;
}

export function getPlantProduction() {
  return cache.plantProduction.slice();
}

export function getPlantDieLife() {
  return cache.plantDieLife.slice();
}

export function getPlantPmSchedule() {
  return cache.plantPmSchedule.slice();
}

export function getPlantReceivables() {
  return cache.plantReceivables.slice();
}

export function getPlantSteelPrices() {
  return cache.plantSteelPrices.slice();
}

export function getPlantCustomerSchedule() {
  return cache.plantCustomerSchedule.slice();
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

export function getInitiatives() {
  return cache.initiatives.slice();
}

export function getClients() {
  return cache.clients.slice();
}

export function getSourceById(sourceId) {
  return cache.sourceIndex.get(sourceId) ?? null;
}

export function getSourceType(sourceId) {
  return inferSourceType(sourceId);
}
