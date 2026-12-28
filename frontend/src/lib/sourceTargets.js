/**
 * Resolve any curated source ID to a client action without importing data
 * directly. Callers pass `lookup` (the read service) and the current task list.
 */
export const MEETING_EVENT = {
  M1: "C001",
  M2: "C002",
  M3: "C004",
  M5: "C016",
  M6: "C019",
  M7: "C025",
};

export function resolveSourceTarget(sourceId, { lookup, tasks = [] } = {}) {
  const id = String(sourceId ?? "");
  if (!id) return null;
  const record = typeof lookup === "function" ? lookup(id) : null;
  const task = tasks.find((item) => item.task_id === id) ?? null;

  if (/^E\d+$/.test(id)) {
    if (!record || !record.email_id) return { type: "missing", sourceId: id };
    return {
      type: "href",
      href: `/mail?thread=${record.thread_id}&email=${record.email_id}`,
    };
  }
  if (/^M\d+$/.test(id)) {
    const eventId = MEETING_EVENT[id];
    if (!eventId) return { type: "missing", sourceId: id };
    return { type: "href", href: `/calendar?event=${eventId}` };
  }
  if (/^C\d{3}$/.test(id)) {
    if (!record || !record.event_id) return { type: "missing", sourceId: id };
    return { type: "href", href: `/calendar?event=${id}` };
  }
  if (/^TK\d+$/.test(id)) {
    if (!task && !record) return { type: "missing", sourceId: id };
    return { type: "href", href: `/tasks?task=${id}` };
  }
  if (/^CMP-/.test(id)) {
    if (!record || !record.competitor_id) return { type: "missing", sourceId: id };
    return { type: "href", href: `/competitors?competitor=${id}` };
  }
  if (/^CU\d+$/.test(id)) {
    if (!record || !record.competitor_id) return { type: "missing", sourceId: id };
    return {
      type: "href",
      href: `/competitors?competitor=${record.competitor_id}&update=${id}`,
    };
  }
  if (/^MT_/.test(id)) {
    if (!record || !record.threadId) return { type: "missing", sourceId: id };
    return { type: "href", href: `/mail?thread=${record.threadId}` };
  }
  if (record) return { type: "drawer", sourceId: id };
  return { type: "missing", sourceId: id };
}
