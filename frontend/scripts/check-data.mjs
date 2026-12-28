#!/usr/bin/env node
/**
 * Curated data guard for the Aravali CEO Assistant.
 *
 * This check only reads frontend/src/data/*.json and local sample source pages
 * under frontend/public/competitor-sources/. It never reads ground_truth/ or
 * any dataset folder outside frontend/.
 *
 * It fails on:
 *  - excluded source IDs (family, wage/incentive, medical, private, noise records)
 *  - private terms (family, wage, medical, union negotiation, personal/OTP)
 *  - references to unknown source IDs
 *  - broken relatedIds
 *  - missing/invalid access values, or CEO-only records not marked ceo-only
 *  - Done tasks without a valid proof source (and TK012 without E035)
 *  - competitor sample records missing the Sample label or local source pages
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MEETING_EVENT } from "../src/lib/sourceTargets.js";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(scriptDir, "..");
const dataDir = path.join(frontendDir, "src", "data");
const publicDir = path.join(frontendDir, "public");

const ALLOWED_ACCESS = new Set(["business", "ceo-only"]);
const CEO_ONLY_IDS = new Set(["E020", "E031", "C034"]);
const TASK_STATUSES = new Set(["not_started", "in_progress", "blocked", "done"]);

const EXCLUDED_IDS = new Set([
  // Emails: newsletter, cold outreach, attendance incentive (wage), school/family
  "E007",
  "E014",
  "E016",
  "E019",
  // Meeting: wage settlement union meeting round 2
  "M4",
  // Calendar: hospital visit / injured worker, wage settlement, family / personal events
  "C011",
  "C013",
  "C014",
  "C018",
  "C030",
  "C031",
  // WhatsApp chats: family group and Mahendra (father/family) direct chat
  "WA:family",
  "WA:dm_mahendra",
  "family",
  "dm_mahendra",
  // Contacts: family, Chairman's family relation, union representatives
  "mahendra",
  "shinde",
  "gaikwad",
  "ananya",
  "ritu",
  // SMS: school, personal FASTag, restaurant, OTP, parent-teacher, club
  "S006",
  "S010",
  "S013",
  "S016",
  "S017",
  "S021",
  // Calls: family / father calls
  "CL007",
  "CL014",
  "CL015",
  "CL016",
  "CL028",
  // Removed transcript segments: attendance incentive (wage), personal guarantee/father, named supervisor/disciplinary safety detail
  "M1-006",
  "M1-007",
  "M5-015",
  "M5-016",
  "M5-017",
  "M6-022",
  "M6-023",
  // Removed WhatsApp messages: family/personal, medical/hospital, wage/union floor, named union rep/audit
  "WA-dm_arvind-008",
  "WA-dm_arvind-009",
  "WA-dm_deepa-007",
  "WA-dm_deepa-008",
  "WA-dm_deepa-010",
  "WA-dm_deepa-015",
  "WA-dm_deepa-016",
  "WA-dm_deepa-021",
  "WA-dm_deepa-022",
  "WA-dm_deepa-028",
  "WA-dm_deepa-029",
  "WA-dm_deepa-030",
  "WA-leadership-022",
  "WA-leadership-023",
  "WA-leadership-025",
  "WA-leadership-026",
  "WA-leadership-027",
  "WA-leadership-044",
  "WA-chakan_plant-016",
  "WA-chakan_plant-017",
  "WA-chakan_plant-023",
  "WA-chakan_plant-039",
  "WA-dm_prakash-007",
  "WA-dm_prakash-009",
  "WA-dm_prakash-010",
  "WA-dm_prakash-011",
  "WA-dm_prakash-016",
  "WA-dm_prakash-017",
]);

const PRIVATE_TERM_RULES = [
  {
    label: "family/private",
    regex:
      /\b(family|families|father|mother|parents?|spouse|wife|husband|daughter|son|sister|brother|didi|papa|mummy|anniversary|wedding|marriage|school|Greenfield Heights|Kiara|Ananya|Ritu|Saffron Terrace|table for 2|puja|Satyanarayan|Gymkhana|flowers?)\b|annual\s+day/i,
  },
  {
    label: "wage/settlement",
    regex:
      /\b(wage|wages|salary|salaries|incentive|incentives|attendance incentive|gratuity|bonus|bonuses|ESIC|ex-gratia|compensation|compensations|payroll|payslip|take-home|settlement|settlements|regularisation|regularization|floor price)\b|\b(9,500|11,500|7,200|6,800|9,000)\b/i,
  },
  {
    label: "medical/identity",
    regex:
      /\b(hospital|hospitals|hospitalised|hospitalized|medical|doctor|doctors|clinic|clinics|fracture|fractured|surgery|surgical|amputation|amputat\w*|admitted|ambulance|Lifecare|Ramesh|Yadav|Dnyaneshwar|Patil|Sachin More|crush injury|fingertip|finger|patient|patients)\b/i,
  },
  {
    label: "union-private",
    regex: /\b(union notes?|union meeting notes?|union representative|Shinde|Gaikwad|Dattatray|Santosh|go-slow|gherao|settlement mandate)\b/i,
  },
  {
    label: "personal/otp",
    regex:
      /\b(OTP|one[- ]time password|FASTag|Moshi Toll|MH12XX0000|annual subscription|Deccan Gymkhana Club|parents' 50th|50th anniversary|father is 74)\b/i,
  },
];

const errors = [];
const addError = (code, where, message) => {
  errors.push({ code, where, message });
};

const visibleRelative = (fullPath) => path.relative(frontendDir, fullPath).replaceAll("\\", "/");

// Domain phrases that legitimately contain words on the private list:
// - "commercial settlement" (customer QPR 1187 trade settlement, E039)
// - "part family/families" and "product family/families" (product portfolio, not private family)
function prepareForPrivateScan(value) {
  return String(value)
    .replace(/\bcommercial\s+settlement\b/gi, "commercial arrangement")
    .replace(/\b(part|product)\s+famil(?:y|ies)\b/gi, "$1 group");
}

function scanStrings(value, relPath, onString) {
  if (typeof value === "string") {
    onString(value, relPath);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanStrings(item, `${relPath}[${index}]`, onString));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      scanStrings(child, relPath ? `${relPath}.${key}` : key, onString);
    }
  }
}

const PRIMARY_ID_KEYS = [
  "company_id",
  "email_id",
  "meeting_id",
  "event_id",
  "sms_id",
  "call_id",
  "task_id",
  "update_id",
  "competitor_id",
  "pm_id",
  "die_id",
  "record_id",
  "id",
];

function primaryIdOf(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  for (const key of PRIMARY_ID_KEYS) {
    if (typeof record[key] === "string" && record[key]) return record[key];
  }
  if (typeof record.sourceId === "string" && record.sourceId.startsWith("WA:")) return record.sourceId;
  if (typeof record.chat_id === "string" && record.chat_id) return `WA:${record.chat_id}`;
  if (typeof record.key === "string" && record.key && typeof record.relationship === "string") return record.key;
  return null;
}

function recordsFromDoc(doc) {
  if (Array.isArray(doc)) return doc;
  if (doc && typeof doc === "object") {
    if (Array.isArray(doc.rows)) return doc.rows;
    return [doc];
  }
  return [];
}

if (!fs.existsSync(dataDir)) {
  console.error(`FAIL ${visibleRelative(dataDir)}: data directory is missing`);
  process.exit(1);
}

const jsonFiles = fs
  .readdirSync(dataDir, { withFileTypes: true })
  .filter(
    (entry) =>
      (entry.isFile() || entry.isSymbolicLink()) &&
      entry.name.endsWith(".json") &&
      fs.statSync(path.join(dataDir, entry.name)).isFile(),
  )
  .map((entry) => entry.name)
  .sort();

if (jsonFiles.length === 0) {
  console.error(`FAIL ${visibleRelative(dataDir)}: no curated JSON files found`);
  process.exit(1);
}

const docs = new Map();
const recordEntries = [];
const knownIds = new Set();
const contactByKey = new Map();

// First pass: parse every data file and collect all canonical record IDs.
for (const file of jsonFiles) {
  const fullPath = path.join(dataDir, file);
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  } catch (error) {
    addError("INVALID_JSON", `src/data/${file}`, error.message);
    continue;
  }
  docs.set(file, doc);
  const records = recordsFromDoc(doc);
  if (records.length === 0) {
    addError("EMPTY_OR_INVALID_FILE", `src/data/${file}`, "expected one record or an array of records");
    continue;
  }
  records.forEach((record, index) => {
    const id = primaryIdOf(record);
    if (!id) {
      addError(
        "MISSING_ID",
        `src/data/${file}[${index}]`,
        "record has no recognised source ID (email_id, meeting_id, event_id, task_id, sourceId, etc.)",
      );
      return;
    }
    if (knownIds.has(id)) {
      addError("DUPLICATE_ID", `src/data/${file}[${index}]`, `duplicate record ID "${id}"`);
    } else {
      knownIds.add(id);
    }
    recordEntries.push({ file, index, record, id });
    if (file === "contacts.json" && typeof record.key === "string") {
      contactByKey.set(record.key, record);
    }
  });
}

const emailThreadIds = new Set(
  (docs.get("emails.json") ?? []).map((email) => email.thread_id).filter(Boolean),
);
const taskIds = new Set(
  (docs.get("tasks.json") ?? []).map((task) => task.task_id).filter(Boolean),
);
const eventIds = new Set(
  (docs.get("calendar.json") ?? []).map((event) => event.event_id).filter(Boolean),
);
const threadIds = new Set(
  (docs.get("mailThreads.json") ?? []).map((thread) => thread.threadId).filter(Boolean),
);

// Second pass: validate every record.
for (const { file, index, record, id } of recordEntries) {
  const where = (relPath = "") => `src/data/${file}[${id}]${relPath ? `.${relPath}` : ""}`;

  if (!ALLOWED_ACCESS.has(record.access)) {
    addError(
      "INVALID_ACCESS",
      where("access"),
      `access must be "business" or "ceo-only", got ${JSON.stringify(record.access)}`,
    );
  }
  if (CEO_ONLY_IDS.has(id) && record.access !== "ceo-only") {
    addError("CEO_ONLY_MISMATCH", where("access"), `record ${id} must be access "ceo-only"`);
  }

  scanStrings(record, "", (text, relPath) => {
    const pathLabel = where(relPath);

    if (EXCLUDED_IDS.has(text) || /^WA-(family|dm_mahendra)-\d+$/.test(text)) {
      addError("EXCLUDED_ID", pathLabel, `excluded source ID "${text}" must not appear in src/data`);
    }

    const prepared = prepareForPrivateScan(text);
    for (const rule of PRIVATE_TERM_RULES) {
      const match = prepared.match(rule.regex);
      if (match) {
        addError("PRIVATE_TERM", pathLabel, `${rule.label} term "${match[0]}" is not allowed in src/data`);
      }
    }
  });

  // Source-reference and relatedIds validation.
  const validateRefs = (value, relPath) => {
    if (Array.isArray(value)) {
      value.forEach((item, itemIndex) => validateRefs(item, `${relPath}[${itemIndex}]`));
      return;
    }
    if (!value || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      const nextPath = relPath ? `${relPath}.${key}` : key;
      if (key === "relatedIds" || key === "sourceIds" || key === "evidenceIds") {
        if (!Array.isArray(child)) {
          addError("INVALID_SHAPE", where(nextPath), `${key} must be an array`);
          continue;
        }
        child.forEach((ref, refIndex) => {
          const refPath = `${where(nextPath)}[${refIndex}]`;
          if (typeof ref !== "string" || !ref) {
            addError("INVALID_REFERENCE", refPath, `${key} entries must be non-empty strings`);
            return;
          }
          if (!knownIds.has(ref)) {
            if (key === "relatedIds") {
              addError("BROKEN_RELATED_ID", refPath, `relatedIds entry "${ref}" does not resolve to a curated record`);
            } else {
              addError("UNKNOWN_SOURCE_ID", refPath, `${key} entry "${ref}" does not resolve to a curated source`);
            }
          }
        });
      } else if (key === "sourceId" || key === "proofSourceId" || key === "completionSourceId") {
        if (typeof child !== "string" || !child) {
          addError("INVALID_REFERENCE", where(nextPath), `${key} must be a non-empty string`);
        } else if (!knownIds.has(child)) {
          addError("UNKNOWN_SOURCE_ID", where(nextPath), `${key} "${child}" does not resolve to a curated source`);
        }
      } else {
        validateRefs(child, nextPath);
      }
    }
  };
  validateRefs(record, "");

  // Deadline-register references: tasks, events, threads and owners must exist.
  if (file === "deadlines.json") {
    if (!taskIds.has(record.taskId)) {
      addError(
        "DEADLINE_UNKNOWN_TASK",
        where("taskId"),
        `deadline taskId "${record.taskId}" does not resolve to a task in tasks.json`,
      );
    }
    if (record.calendarEventId && !eventIds.has(record.calendarEventId)) {
      addError(
        "DEADLINE_UNKNOWN_EVENT",
        where("calendarEventId"),
        `deadline calendarEventId "${record.calendarEventId}" does not resolve to an event in calendar.json`,
      );
    }
    if (record.threadId && !threadIds.has(record.threadId)) {
      addError(
        "DEADLINE_UNKNOWN_THREAD",
        where("threadId"),
        `deadline threadId "${record.threadId}" does not resolve to a mail thread in mailThreads.json`,
      );
    }
    if (record.ownerId && !contactByKey.has(record.ownerId)) {
      addError(
        "DEADLINE_UNKNOWN_OWNER",
        where("ownerId"),
        `deadline ownerId "${record.ownerId}" does not resolve to a contact key in contacts.json`,
      );
    }
  }

  // Mail-thread references: every thread must match an email thread and owner.
  if (file === "mailThreads.json") {
    if (!emailThreadIds.has(record.threadId)) {
      addError(
        "THREAD_UNKNOWN_EMAIL_THREAD",
        where("threadId"),
        `mail thread "${record.threadId}" does not exist in emails.json`,
      );
    }
    if (record.ownerId && !contactByKey.has(record.ownerId)) {
      addError(
        "THREAD_UNKNOWN_OWNER",
        where("ownerId"),
        `mail thread ownerId "${record.ownerId}" does not resolve to a contact key in contacts.json`,
      );
    }
  }

  // Risk references are resolved by the generic relatedIds/sourceIds checks above.

  // Curated briefings may only point at an existing calendar event.
  if (file === "briefings.json" && record.eventId) {
    if (!eventIds.has(record.eventId)) {
      addError(
        "BRIEFING_UNKNOWN_EVENT",
        where("eventId"),
        `briefing eventId "${record.eventId}" does not resolve to an event in calendar.json`,
      );
    }
  }

  // Task invariants.
  if (file === "tasks.json") {
    if (!TASK_STATUSES.has(record.status)) {
      addError("INVALID_TASK_STATUS", where("status"), `unknown task status ${JSON.stringify(record.status)}`);
    }
    if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
      addError("TASK_WITHOUT_SOURCE", where("sourceIds"), "task must cite at least one source ID");
    }
    if (!record.ownerKey || !contactByKey.has(record.ownerKey)) {
      addError("UNKNOWN_TASK_OWNER", where("ownerKey"), `task ownerKey ${JSON.stringify(record.ownerKey)} is not in contacts.json`);
    } else if (contactByKey.get(record.ownerKey).name !== record.owner) {
      addError(
        "TASK_OWNER_MISMATCH",
        where("owner"),
        `owner "${record.owner}" does not match contacts.json contact "${contactByKey.get(record.ownerKey).name}"`,
      );
    }
    if (record.status === "done") {
      if (!record.proofSourceId || !record.completedAt || !Number.isFinite(Date.parse(record.completedAt))) {
        addError(
          "DONE_TASK_WITHOUT_PROOF",
          where("proofSourceId"),
          "a Done task must have proofSourceId and a valid completedAt timestamp",
        );
      }
      if (record.task_id === "TK012" && record.proofSourceId !== "E035") {
        addError(
          "TK012_PROOF_MISMATCH",
          where("proofSourceId"),
          "TK012 is Done only with proof source E035 (final 8D sent 24 Nov 2026 13:05 IST); otherwise it must stay open",
        );
      }
    }
  }

  // Sample competitor invariants.
  if (file === "competitors.json" || file === "competitorUpdates.json") {
    if (record.sample !== true || record.label !== "Sample") {
      addError("SAMPLE_LABEL_MISSING", where("sample"), "competitor data must be labelled sample: true and label: \"Sample\"");
    }
    if (file === "competitorUpdates.json") {
      if (typeof record.competitor_id !== "string" || !knownIds.has(record.competitor_id)) {
        addError("UNKNOWN_SOURCE_ID", where("competitor_id"), "competitor_id does not resolve to competitors.json");
      }
      if (typeof record.sourceHref !== "string" || !/^\/competitor-sources\/cu\d{2}\.html$/.test(record.sourceHref)) {
        addError(
          "COMPETITOR_SOURCE_NOT_LOCAL",
          where("sourceHref"),
          "competitor sourceHref must be a local /competitor-sources/cuNN.html path (no external/made-up URLs)",
        );
      } else {
        const target = path.join(publicDir, record.sourceHref.replace(/^\//, ""));
        if (!fs.existsSync(target)) {
          addError(
            "COMPETITOR_SOURCE_MISSING",
            where("sourceHref"),
            `local sample source page ${record.sourceHref} does not exist under public/`,
          );
        }
      }
      scanStrings(record, "", (text, relPath) => {
        if (/^https?:\/\//i.test(text)) {
          addError("COMPETITOR_EXTERNAL_URL", where(relPath), "external URLs are not allowed in sample competitor data");
        }
      });
    }
  }

  // Sample calendar entries must say Sample in data and on screen.
  if (file === "calendar.json" && record.sample === true && record.label !== "Sample") {
    addError("SAMPLE_LABEL_MISSING", where("label"), "sample calendar records must have label: \"Sample\"");
  }

  // A meeting transcript may be linked only from its one mapped calendar event.
  if (file === "calendar.json") {
    (record.relatedIds ?? []).forEach((ref, refIndex) => {
      if (typeof ref !== "string" || !/^M\d+$/.test(ref)) return;
      const mappedEvent = MEETING_EVENT[ref];
      if (mappedEvent !== record.event_id) {
        addError(
          "EVENT_MEETING_MISMATCH",
          where(`relatedIds[${refIndex}]`),
          `meeting ${ref} belongs to ${mappedEvent ?? "no mapped event"}, not ${record.event_id}`,
        );
      }
    });
  }
  if (file === "meetings.json" && MEETING_EVENT[record.meeting_id]) {
    const mappedEvent = MEETING_EVENT[record.meeting_id];
    if (!(record.relatedIds ?? []).includes(mappedEvent)) {
      addError(
        "MEETING_EVENT_LINK_MISSING",
        where("relatedIds"),
        `meeting ${record.meeting_id} must link its calendar event ${mappedEvent}`,
      );
    }
  }

  // Initiative invariants: typed records, contact owners and labelled sample progress.
  if (file === "initiatives.json") {
    if (!["project", "achievement", "erp"].includes(record.type)) {
      addError("INITIATIVE_TYPE_INVALID", where("type"), "initiative type must be project, achievement or erp");
    }
    if (record.title === undefined || !String(record.title).trim()) {
      addError("INITIATIVE_TITLE_MISSING", where("title"), "initiative must have a title");
    }
    if (record.type === "achievement" && !record.date) {
      addError("ACHIEVEMENT_DATE_MISSING", where("date"), "achievement must carry its completion date");
    }
    if (record.ownerKey) {
      if (!contactByKey.has(record.ownerKey)) {
        addError("INITIATIVE_UNKNOWN_OWNER", where("ownerKey"), `ownerKey "${record.ownerKey}" is not in contacts.json`);
      } else if (record.owner && contactByKey.get(record.ownerKey).name !== record.owner) {
        addError("INITIATIVE_OWNER_MISMATCH", where("owner"), `owner "${record.owner}" does not match contacts.json`);
      }
    }
    if (record.progress) {
      const { pct, sample, label } = record.progress;
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        addError("INITIATIVE_PROGRESS_INVALID", where("progress.pct"), "progress pct must be between 0 and 100");
      }
      if (sample === true && label !== "Sample") {
        addError("SAMPLE_LABEL_MISSING", where("progress.label"), "sample progress must be labelled \"Sample\"");
      }
    }
    if (record.sample === true && record.label !== "Sample") {
      addError("SAMPLE_LABEL_MISSING", where("label"), "sample initiatives must be labelled \"Sample\"");
    }
  }

  // Client alias records are business metadata only.
  if (file === "clients.json" && record.access !== "business") {
    addError("CLIENT_ACCESS_INVALID", where("access"), "client alias records must be business access");
  }

  // SOP invariants.
  if (file === "sops.json") {
    if (record.label !== "Sample SOP, not company policy") {
      addError("SOP_LABEL_MISSING", where("label"), "SOP data must be labelled \"Sample SOP, not company policy\"");
    }
    if (record.status !== "approved" && record.status !== "draft" && record.status !== "outdated") {
      addError("SOP_STATUS_INVALID", where("status"), "SOP status must be one of: approved, draft, outdated");
    }
    if (!Array.isArray(record.sections) || !record.sections.every(s => Array.isArray(s.steps))) {
      addError("SOP_SECTIONS_INVALID", where("sections"), "SOP sections must have steps arrays");
    }
    if (record.relatedIds) {
      record.relatedIds.forEach((ref, refIndex) => {
        const refPath = `${where(`relatedIds[${refIndex}]`)}`;
        if (typeof ref !== "string" || !ref) {
          addError("INVALID_REFERENCE", refPath, `relatedIds entries must be non-empty strings`);
        } else if (!knownIds.has(ref)) {
          addError("BROKEN_RELATED_ID", refPath, `relatedIds entry "${ref}" does not resolve to a curated record`);
        }
      });
    }
  }
}

// Every mapped meeting must be linked from its one calendar event.
const calendarRecords = docs.get("calendar.json") ?? [];
for (const [meetingId, eventId] of Object.entries(MEETING_EVENT)) {
  const eventRecord = calendarRecords.find((event) => event.event_id === eventId);
  if (!eventRecord || !(eventRecord.relatedIds ?? []).includes(meetingId)) {
    addError(
      "EVENT_MEETING_LINK_MISSING",
      "src/data/calendar.json",
      `event ${eventId} must link meeting ${meetingId}`,
    );
  }
}

// Every business email thread must have exactly one curated mail-thread record.
for (const threadId of emailThreadIds) {
  if (!threadIds.has(threadId)) {
    addError(
      "THREAD_COVERAGE_GAP",
      "src/data/mailThreads.json",
      `email thread "${threadId}" has no mailThreads.json record`,
    );
  }
}
for (const threadId of threadIds) {
  if (!emailThreadIds.has(threadId)) {
    addError(
      "THREAD_UNKNOWN_EMAIL_THREAD",
      "src/data/mailThreads.json",
      `mailThreads.json thread "${threadId}" has no emails in emails.json`,
    );
  }
}

// Extra safeguard: competitor source pages themselves must not link externally.
const competitorSourceDir = path.join(publicDir, "competitor-sources");
if (fs.existsSync(competitorSourceDir)) {
  for (const name of fs.readdirSync(competitorSourceDir).filter((n) => n.endsWith(".html")).sort()) {
    const html = fs.readFileSync(path.join(competitorSourceDir, name), "utf8");
    if (/https?:\/\//i.test(html)) {
      addError("COMPETITOR_EXTERNAL_URL", `public/competitor-sources/${name}`, "sample source pages must not contain external URLs");
    }
  }
}

// ---------- report ----------
const fileCounts = jsonFiles.map((file) => {
  const doc = docs.get(file);
  const records = doc === undefined ? [] : recordsFromDoc(doc);
  return { file, count: records.length };
});

if (errors.length > 0) {
  console.error(`Data check FAILED with ${errors.length} error${errors.length === 1 ? "" : "s"}:`);
  for (const error of errors) {
    console.error(`  [${error.code}] ${error.where} — ${error.message}`);
  }
  console.error("");
  console.error("Checked files and record counts:");
  for (const { file, count } of fileCounts) {
    console.error(`  ${file.padEnd(30)} ${String(count).padStart(3)} record${count === 1 ? "" : "s"}`);
  }
  process.exit(1);
}

const emailRecords = docs.get("emails.json") ?? [];
const meetingRecords = docs.get("meetings.json") ?? [];
const chatRecords = docs.get("chats.json") ?? [];
const taskRecords = docs.get("tasks.json") ?? [];
const competitorRecords = docs.get("competitors.json") ?? [];
const updateRecords = docs.get("competitorUpdates.json") ?? [];
const totalSegments = meetingRecords.reduce((sum, meeting) => sum + (meeting.segments?.length ?? 0), 0);
const totalMessages = chatRecords.reduce((sum, chat) => sum + (chat.messages?.length ?? 0), 0);
const doneTasks = taskRecords.filter((task) => task.status === "done");
const ceoOnlyEmails = emailRecords.filter((email) => email.access === "ceo-only").map((email) => email.email_id);
const sampleCompetitors = competitorRecords.filter((record) => record.sample === true).length;
const sampleUpdates = updateRecords.filter((record) => record.sample === true).length;

console.log("Data check PASSED — 0 errors.");
console.log(`  Known curated record IDs: ${knownIds.size}`);
console.log("  Record counts by file:");
for (const { file, count } of fileCounts) {
  const suffix =
    file === "meetings.json"
      ? ` (${totalSegments} transcript segments)`
      : file === "chats.json"
        ? ` (${totalMessages} messages)`
        : file === "tasks.json"
          ? ` (${doneTasks.length} Done; proof ${doneTasks.map((t) => `${t.task_id}:${t.proofSourceId}`).join(", ") || "none"})`
          : "";
  console.log(`    ${file.padEnd(30)} ${String(count).padStart(3)} record${count === 1 ? "" : "s"}${suffix}`);
}
console.log(
  `  CEO-only records: ${[...ceoOnlyEmails, ...(docs.get("calendar.json") ?? []).filter((event) => event.access === "ceo-only").map((event) => event.event_id)].join(", ")}`,
);
console.log(
  `  Sample competitor data: ${sampleCompetitors} competitor profiles, ${sampleUpdates} updates, ${updateRecords.length} local source page(s) verified under public/competitor-sources/`,
);
const initiativeRecords = docs.get("initiatives.json") ?? [];
const sampleCalendarRecords = (docs.get("calendar.json") ?? []).filter((event) => event.sample === true);
console.log(
  `  Initiatives: ${initiativeRecords.filter((item) => item.type === "project").length} projects, ${initiativeRecords.filter((item) => item.type === "achievement").length} achievements, ${initiativeRecords.filter((item) => item.progress?.sample === true).length} sample progress bar(s)`,
);
console.log(
  `  Sample calendar records: ${sampleCalendarRecords.map((event) => `${event.event_id} (${event.label})`).join(", ") || "none"}`,
);
console.log("  Private terms scanned: family/private, wage/settlement, medical/identity, union-private, personal/OTP");
