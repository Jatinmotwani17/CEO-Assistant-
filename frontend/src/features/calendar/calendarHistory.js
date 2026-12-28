import { DEMO_TODAY } from "../../lib/constants.js";
import { formatDate } from "../../lib/dates.js";

const CITATION_PATTERN =
  /(?:E\d+|M\d+|C\d{3}|TK\d+|S\d+|WA:[A-Za-z0-9_]+|(?:RK|DT)_[A-Za-z0-9_]+)/g;

function normalise(value) {
  return String(value ?? "").toLowerCase();
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mentionsAlias(text, alias) {
  const needle = normalise(alias).trim();
  if (!needle) return false;
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(needle)}([^a-z0-9]|$)`);
  return pattern.test(normalise(text));
}

function clientAliases(client) {
  return [...new Set([client.name, client.shortName, ...(client.aliases ?? [])].filter(Boolean))];
}

export function extractCitationIds(text) {
  const matches = String(text ?? "").match(CITATION_PATTERN);
  return matches ? [...new Set(matches)] : [];
}

/**
 * Attribute an event to exactly one external client, or none.
 * Explicit event.clientId wins; otherwise title/alias or external attendee
 * organisation must point to one client only. Ambiguous matches return null.
 */
export function findEventClient(event, clients = [], contacts = []) {
  if (!event) return null;
  if (event.clientId) {
    const explicit = clients.find((client) => client.id === event.clientId);
    if (explicit) return explicit;
  }
  const contactOrg = new Map(contacts.map((contact) => [contact.name, contact.organisation]));
  const matched = new Map();
  for (const client of clients) {
    const organisations = new Set(client.organisations ?? []);
    const attendeeMatch = (event.attendees ?? []).some((name) =>
      organisations.has(contactOrg.get(name)),
    );
    const titleMatch = clientAliases(client).some((alias) =>
      mentionsAlias(event.title ?? "", alias),
    );
    if (attendeeMatch || titleMatch) matched.set(client.id, client);
  }
  return matched.size === 1 ? [...matched.values()][0] : null;
}

/**
 * Build client attribution maps for events, meetings and email threads.
 * Thread attribution is strict:
 *  - external participant organisations must point to exactly one client;
 *  - internal-only threads fall back to client event/meeting/email anchors or
 *    a client alias in the subject, and only when exactly one client matches.
 */
export function buildClientAttribution({
  calendarEvents = [],
  meetings = [],
  emails = [],
  mailThreads = [],
  clients = [],
  contacts = [],
}) {
  const eventClient = new Map();
  for (const event of calendarEvents) {
    eventClient.set(event.event_id, findEventClient(event, clients, contacts)?.id ?? null);
  }

  const meetingClient = new Map();
  for (const meeting of meetings) {
    const linkedEvent = calendarEvents.find((event) =>
      (event.relatedIds ?? []).includes(meeting.meeting_id),
    );
    let clientId = linkedEvent ? eventClient.get(linkedEvent.event_id) ?? null : null;
    if (!clientId) {
      const orgs = new Set(
        (meeting.attendees ?? []).map((attendee) => attendee.organisation).filter(Boolean),
      );
      const matched = clients.filter((client) =>
        (client.organisations ?? []).some((org) => orgs.has(org)),
      );
      if (matched.length === 1) clientId = matched[0].id;
    }
    meetingClient.set(meeting.meeting_id, clientId);
  }

  const orgToClients = new Map();
  for (const client of clients) {
    for (const org of client.organisations ?? []) {
      if (!orgToClients.has(org)) orgToClients.set(org, []);
      orgToClients.get(org).push(client.id);
    }
  }
  const contactOrg = new Map(contacts.map((contact) => [contact.name, contact.organisation]));
  const emailsByThread = new Map();
  for (const email of emails) {
    if (!emailsByThread.has(email.thread_id)) emailsByThread.set(email.thread_id, []);
    emailsByThread.get(email.thread_id).push(email);
  }

  const scopedByClient = new Map();
  const addScoped = (clientId, id) => {
    if (!clientId || !id) return;
    if (!scopedByClient.has(clientId)) scopedByClient.set(clientId, new Set());
    scopedByClient.get(clientId).add(id);
  };
  for (const event of calendarEvents) addScoped(eventClient.get(event.event_id), event.event_id);
  for (const [meetingId, clientId] of meetingClient) addScoped(clientId, meetingId);

  const threadClient = new Map();
  const allThreadIds = new Set([
    ...mailThreads.map((thread) => thread.threadId),
    ...emails.map((email) => email.thread_id),
  ]);
  for (const threadId of allThreadIds) {
    const thread = mailThreads.find((item) => item.threadId === threadId) ?? null;
    const threadEmails = emailsByThread.get(threadId) ?? [];
    const participantClients = new Set();
    for (const email of threadEmails) {
      for (const person of [email.from, ...(email.to ?? []), ...(email.cc ?? [])]) {
        const org = contactOrg.get(person?.name);
        for (const clientId of orgToClients.get(org) ?? []) participantClients.add(clientId);
      }
    }
    let clientId = null;
    if (participantClients.size === 1) {
      clientId = [...participantClients][0];
    } else if (participantClients.size === 0) {
      const relatedIds = new Set(
        [
          threadId,
          thread?.id,
          ...(thread?.relatedIds ?? []),
          ...threadEmails.map((email) => email.email_id),
        ].filter(Boolean),
      );
      const matched = new Set();
      for (const client of clients) {
        const anchored = [
          ...(client.sourceIds ?? []).filter((id) => /^(E\d+|M\d+|C\d{3})$/.test(id)),
          ...[...scopedByClient.get(client.id) ?? []],
        ];
        const anchorMatch = anchored.some((id) => relatedIds.has(id));
        const subjectMatch = clientAliases(client).some((alias) =>
          mentionsAlias(thread?.subject ?? "", alias),
        );
        if (anchorMatch || subjectMatch) matched.add(client.id);
      }
      if (matched.size === 1) clientId = [...matched][0];
    }
    threadClient.set(threadId, clientId);
    addScoped(clientId, threadId);
    if (clientId && thread?.id) addScoped(clientId, thread.id);
    if (clientId) {
      for (const email of threadEmails) addScoped(clientId, email.email_id);
    }
  }

  return { eventClient, meetingClient, threadClient, scopedByClient };
}

/**
 * Client history for an event, limited to records dated on or before the cutoff
 * (30 Nov 2026). Only records attributed to the event's single client are
 * returned; internal events and ambiguous matches return an empty history.
 */
export function buildClientHistory({
  event,
  calendarEvents = [],
  meetings = [],
  emails = [],
  mailThreads = [],
  tasks = [],
  briefings = [],
  clients = [],
  contacts = [],
  cutoffDate = DEMO_TODAY,
}) {
  const empty = {
    client: null,
    cutoffDate,
    pastMeetings: [],
    mails: [],
    commitments: [],
    openTasks: [],
  };
  if (!event) return empty;
  const client = findEventClient(event, clients, contacts);
  if (!client) return empty;

  const { eventClient, threadClient, scopedByClient } = buildClientAttribution({
    calendarEvents,
    meetings,
    emails,
    mailThreads,
    clients,
    contacts,
  });
  const inHistory = (value) => {
    const key = String(value ?? "").slice(0, 10);
    return Boolean(key) && key <= cutoffDate;
  };
  const clientEvents = calendarEvents.filter(
    (item) => eventClient.get(item.event_id) === client.id,
  );
  const clientEmails = emails.filter(
    (email) => threadClient.get(email.thread_id) === client.id,
  );
  const selectedStartMs = Date.parse(event.start ?? "");

  const pastMeetings = clientEvents
    .filter((item) => {
      if (item.event_id === event.event_id) return false;
      if (!inHistory(item.start)) return false;
      if (!Number.isNaN(selectedStartMs) && Date.parse(item.start) >= selectedStartMs) return false;
      return true;
    })
    .sort((a, b) => Date.parse(b.start) - Date.parse(a.start))
    .map((item) => ({
      id: item.event_id,
      title: item.title,
      start: item.start,
      end: item.end ?? null,
      status: item.status ?? "confirmed",
      location: item.location ?? "",
      organiser: item.organiser ?? "",
      sample: item.sample === true,
      access: item.access ?? "business",
      sourceIds: [
        item.event_id,
        ...(item.relatedIds ?? []).filter((id) => /^M\d+$/.test(id)),
      ],
    }));

  const mails = clientEmails
    .filter((email) => inHistory(email.datetime))
    .sort((a, b) => Date.parse(b.datetime) - Date.parse(a.datetime))
    .map((email) => ({
      id: email.email_id,
      subject: email.subject,
      datetime: email.datetime,
      from: email.from?.name ?? "Unknown",
      threadId: email.thread_id,
      sourceIds: [email.email_id],
    }));

  const commitments = [];
  for (const briefing of briefings) {
    if (!briefing.eventId) continue;
    const briefingEvent = calendarEvents.find((item) => item.event_id === briefing.eventId);
    if (!briefingEvent) continue;
    if (eventClient.get(briefingEvent.event_id) !== client.id) continue;
    if (!inHistory(briefingEvent.start)) continue;
    (briefing.commitments ?? []).forEach((line, index) => {
      const citations = extractCitationIds(line);
      commitments.push({
        id: `${briefing.id}-${index}`,
        text: line,
        briefingId: briefing.id,
        eventId: briefingEvent.event_id,
        eventTitle: briefingEvent.title,
        date: briefingEvent.start,
        sourceIds: citations.length ? citations : [briefingEvent.event_id],
      });
    });
  }
  commitments.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  const scopedIds = scopedByClient.get(client.id) ?? new Set();
  for (const eventItem of clientEvents) scopedIds.add(eventItem.event_id);
  for (const email of clientEmails) scopedIds.add(email.email_id);
  // Match tasks by their primary sourceIds only; relatedIds can cite another
  // client's document (for example TK007 cites Vajra's E035 as a template).
  const openTasks = tasks
    .filter((task) => task.status !== "done")
    .filter((task) =>
      (task.sourceIds ?? []).some((id) => scopedIds.has(id)),
    )
    .sort((a, b) => {
      const aDue = a.dueDate ?? "9999-12-31";
      const bDue = b.dueDate ?? "9999-12-31";
      return aDue.localeCompare(bDue) || a.task_id.localeCompare(b.task_id);
    })
    .map((task) => ({
      id: task.task_id,
      title: task.title,
      owner: task.owner,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate ?? null,
      sourceIds: [task.task_id, ...(task.sourceIds ?? [])],
    }));

  return { client, cutoffDate, pastMeetings, mails, commitments, openTasks };
}

function taskLine(task) {
  const due = task.dueDate ? formatDate(task.dueDate) : "No date set";
  return `Open task: ${task.title} — ${task.owner}, due ${due}`;
}

/**
 * "Quick summary (from records)" for events without a written briefing.
 * Every line carries at least one source ID. Client events use the same
 * strictly attributed history as the timeline; internal events use only
 * their linked records. Nothing is labelled AI.
 */
export function buildQuickSummary({
  event,
  history,
  emails = [],
  meetings = [],
  tasks = [],
  chats = [],
  sms = [],
}) {
  if (!event) return [];
  const lines = [];

  if (history?.client) {
    for (const task of history.openTasks) {
      lines.push({
        id: `quick-task-${task.id}`,
        text: taskLine(task),
        sourceIds: [task.id],
      });
    }
    for (const commitment of history.commitments) {
      lines.push({
        id: `quick-commitment-${commitment.id}`,
        text: `Commitment: ${commitment.text}`,
        sourceIds: commitment.sourceIds,
      });
    }
    for (const mail of history.mails.slice(0, 3)) {
      lines.push({
        id: `quick-mail-${mail.id}`,
        text: `Mail: ${mail.subject} — ${mail.from}, ${formatDate(mail.datetime)}`,
        sourceIds: [mail.id],
      });
    }
    const lastMeeting = history.pastMeetings[0];
    if (lastMeeting) {
      lines.push({
        id: `quick-meeting-${lastMeeting.id}`,
        text: `Last meeting: ${lastMeeting.title} — ${formatDate(lastMeeting.start)}`,
        sourceIds: lastMeeting.sourceIds,
      });
    }
  } else {
    const linkedIds = [...new Set(event.relatedIds ?? [])];
    for (const id of linkedIds) {
      const linkedTask = tasks.find((task) => task.task_id === id);
      if (linkedTask) {
        lines.push({
          id: `quick-task-${id}`,
          text: taskLine(linkedTask),
          sourceIds: [linkedTask.task_id],
        });
        continue;
      }
      const linkedMeeting = meetings.find((meeting) => meeting.meeting_id === id);
      if (linkedMeeting) {
        lines.push({
          id: `quick-meeting-${id}`,
          text: `Meeting recording: ${linkedMeeting.title} — ${formatDate(linkedMeeting.start)}`,
          sourceIds: [linkedMeeting.meeting_id],
        });
        continue;
      }
      const linkedEmail = emails.find((email) => email.email_id === id);
      if (linkedEmail) {
        lines.push({
          id: `quick-mail-${id}`,
          text: `Mail: ${linkedEmail.subject} — ${linkedEmail.from?.name ?? "Unknown"}, ${formatDate(linkedEmail.datetime)}`,
          sourceIds: [linkedEmail.email_id],
        });
        continue;
      }
      const linkedChat = chats.find(
        (chat) => chat.sourceId === id || chat.chat_id === id,
      );
      if (linkedChat) {
        lines.push({
          id: `quick-chat-${id}`,
          text: `Chat evidence: ${linkedChat.chat_name} (${linkedChat.sourceId ?? id})`,
          sourceIds: [linkedChat.sourceId ?? id],
        });
        continue;
      }
      const linkedSms = sms.find((message) => message.sms_id === id);
      if (linkedSms) {
        lines.push({
          id: `quick-sms-${id}`,
          text: `SMS: ${linkedSms.sender_id} — ${formatDate(linkedSms.datetime)}`,
          sourceIds: [linkedSms.sms_id],
        });
        continue;
      }
      lines.push({
        id: `quick-record-${id}`,
        text: `Linked record: ${id}`,
        sourceIds: [id],
      });
    }
    for (const task of tasks) {
      const directlyLinked = [
        ...(task.sourceIds ?? []),
        ...(task.relatedIds ?? []),
      ].includes(event.event_id);
      if (!directlyLinked) continue;
      if (lines.some((line) => line.id === `quick-task-${task.task_id}`)) continue;
      lines.push({
        id: `quick-task-${task.task_id}`,
        text: taskLine(task),
        sourceIds: [task.task_id],
      });
    }
  }

  if (lines.length === 0) {
    return [{ id: "quick-none", text: "No records linked", sourceIds: [] }];
  }
  return lines;
}
