import { DEMO_TODAY } from "../../lib/constants.js";
import { addDays, getWeekStart } from "../../lib/dates.js";

/**
 * Pure task-board logic. All counts and groups are derived from the task list
 * passed in, so browser-memory status changes and mail-created tasks flow
 * through automatically.
 */

export const BOARD_COLUMNS = [
  { key: "not_started", label: "Not started" },
  { key: "in_progress", label: "In progress" },
  { key: "blocked", label: "Blocked" },
  { key: "done", label: "Done" },
];

export const DUE_BUCKETS = [
  { key: "overdue", label: "Overdue" },
  { key: "today", label: "Today" },
  { key: "this_week", label: "This week" },
  { key: "later", label: "Later" },
  { key: "no_date", label: "No date" },
];

const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };

function byDueThenPriority(a, b) {
  return (
    String(a.dueDate ?? "9999-12-31").localeCompare(String(b.dueDate ?? "9999-12-31")) ||
    (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9) ||
    a.task_id.localeCompare(b.task_id)
  );
}

export function isOpenTask(task) {
  return Boolean(task) && task.status !== "done";
}

export function getTabCounts(tasks = []) {
  const mine = tasks.filter((task) => task.ownerKey === "vikram").length;
  return { mine, team: tasks.length - mine, all: tasks.length };
}

export function filterTasks(tasks = [], { tab = "mine", priority = "all", owner = null } = {}) {
  return tasks.filter((task) => {
    if (tab === "mine" ? task.ownerKey !== "vikram" : task.ownerKey === "vikram") return false;
    if (priority && priority !== "all" && task.priority !== priority) return false;
    if (owner && task.ownerKey !== owner) return false;
    return true;
  });
}

export function buildBoard(tasks = []) {
  const groups = new Map(BOARD_COLUMNS.map((column) => [column.key, []]));
  for (const task of tasks) {
    const bucket = groups.get(task.status) ?? groups.get("not_started");
    bucket.push(task);
  }
  return BOARD_COLUMNS.map((column) => ({
    ...column,
    tasks: [...groups.get(column.key)].sort(byDueThenPriority),
  }));
}

export function getDueWeekEnd(today = DEMO_TODAY) {
  return addDays(getWeekStart(today), 6);
}

export function getDueBucketKey(task, today = DEMO_TODAY) {
  if (!task?.dueDate) return "no_date";
  const due = task.dueDate;
  if (due < today) return "overdue";
  if (due === today) return "today";
  if (due <= getDueWeekEnd(today)) return "this_week";
  return "later";
}

export function buildDueBuckets(tasks = [], today = DEMO_TODAY) {
  const groups = new Map(DUE_BUCKETS.map((bucket) => [bucket.key, []]));
  for (const task of tasks) {
    groups.get(getDueBucketKey(task, today)).push(task);
  }
  return DUE_BUCKETS.map((bucket) => ({
    ...bucket,
    tasks: [...groups.get(bucket.key)].sort(byDueThenPriority),
  }));
}

/**
 * Workload chart: all owners with task records, counting ONLY open tasks.
 * `matches` optionally narrows which open tasks count (e.g. priority filter)
 * without dropping owners from the chart.
 */
export function buildOwnerWorkload(tasks = [], matches = () => true) {
  const byOwner = new Map();
  for (const task of tasks) {
    const ownerKey = task.ownerKey ?? task.owner;
    if (!byOwner.has(ownerKey)) {
      byOwner.set(ownerKey, {
        ownerKey,
        owner: task.owner,
        openCount: 0,
        totalCount: 0,
      });
    }
    const row = byOwner.get(ownerKey);
    row.totalCount += 1;
    if (isOpenTask(task) && matches(task)) row.openCount += 1;
  }
  return [...byOwner.values()].sort(
    (a, b) => b.openCount - a.openCount || a.owner.localeCompare(b.owner),
  );
}
