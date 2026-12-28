export const SOURCE_TYPE_LABELS = {
  email: "Mail",
  meeting: "Meeting recording",
  calendar: "Calendar event",
  task: "Task",
  competitor: "Competitor",
  chat: "WhatsApp",
  sms: "SMS",
  plant: "Plant record",
  sample: "Sample",
  document: "Document",
};

/**
 * Source IDs keep their dataset prefixes so a chip always points at its origin.
 * E045 = email, M7 = meeting recording, C027 = calendar event, TK003 = task,
 * CMP-03 / CU05 = competitor / update, WA:chat = WhatsApp, S019 = SMS.
 */
export function inferSourceType(id = "") {
  const value = String(id);
  if (value === "Sample" || value.toLowerCase() === "sample") return "sample";
  if (/^E\d+$/.test(value)) return "email";
  if (/^M\d+$/.test(value)) return "meeting";
  if (/^C\d{3}$/.test(value)) return "calendar";
  if (/^TK\d+$/.test(value)) return "task";
  if (/^CMP-/.test(value) || /^CU\d+$/.test(value)) return "competitor";
  if (/^WA:/.test(value)) return "chat";
  if (/^S\d+$/.test(value)) return "sms";
  if (/^(PM-|KT-|VM-|BD-)/.test(value)) return "plant";
  return "document";
}

export function getSourceTitle(id, type = inferSourceType(id)) {
  const label = SOURCE_TYPE_LABELS[type] ?? SOURCE_TYPE_LABELS.document;
  return `${label}: ${id}`;
}
