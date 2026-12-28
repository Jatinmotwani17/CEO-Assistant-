#!/usr/bin/env node
/**
 * Assert-based self-check for the Tasks board, workload and due-date models.
 * Reads only curated data under frontend/src/data; no ground_truth access.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  BOARD_COLUMNS,
  DUE_BUCKETS,
  buildBoard,
  buildDueBuckets,
  buildOwnerWorkload,
  filterTasks,
  getDueBucketKey,
  getDueWeekEnd,
  getTabCounts,
} from "../src/features/tasks/tasksUtils.js";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(scriptDir, "..", "src", "data");
const read = (file) => JSON.parse(fs.readFileSync(path.join(dataDir, file), "utf8"));

const tasks = read("tasks.json");

// --- board columns and computed counts (all tasks)
assert.deepEqual(
  BOARD_COLUMNS.map((column) => column.key),
  ["not_started", "in_progress", "blocked", "done"],
);
const board = buildBoard(tasks);
const boardCounts = Object.fromEntries(board.map((column) => [column.key, column.tasks.length]));
assert.deepEqual(boardCounts, { not_started: 7, in_progress: 5, blocked: 2, done: 2 });
assert.equal(board.reduce((sum, column) => sum + column.tasks.length, 0), tasks.length);
assert.deepEqual(
  board.find((column) => column.key === "blocked").tasks.map((task) => task.task_id),
  ["TK008", "TK006"],
);
assert.deepEqual(
  board.find((column) => column.key === "done").tasks.map((task) => task.task_id),
  ["TK012", "TK009"],
);

// --- tabs and filters
const tabCounts = getTabCounts(tasks);
assert.deepEqual(tabCounts, { mine: 6, team: 10, all: 16 });
assert.equal(filterTasks(tasks, { tab: "mine" }).length, 6);
assert.equal(filterTasks(tasks, { tab: "team" }).length, 10);
assert.deepEqual(
  filterTasks(tasks, { tab: "team", priority: "critical" })
    .map((task) => task.task_id)
    .sort(),
  ["TK003", "TK006", "TK008", "TK015"],
);
assert.deepEqual(
  filterTasks(tasks, { tab: "team", owner: "sunita" })
    .map((task) => task.task_id)
    .sort(),
  ["TK006", "TK015", "TK016"],
);
assert.deepEqual(
  filterTasks(tasks, { tab: "team", owner: "sunita", priority: "high" })
    .map((task) => task.task_id),
  ["TK016"],
);
assert.equal(
  filterTasks(tasks, { tab: "team", priority: "low" }).length +
    filterTasks(tasks, { tab: "mine", priority: "low" }).length,
  1,
);

// --- workload chart: open tasks only, all owners
const workload = buildOwnerWorkload(tasks);
const workloadByOwner = Object.fromEntries(
  workload.map((row) => [row.ownerKey, row.openCount]),
);
assert.deepEqual(workloadByOwner, {
  vikram: 6,
  anjali: 2,
  sunita: 3,
  sanjay: 1,
  prakash: 1,
  tanvi: 1,
  rohit: 0,
});
assert.equal(workload.reduce((sum, row) => sum + row.openCount, 0), 14);
assert.equal(workload[0].ownerKey, "vikram");
assert.equal(workload.find((row) => row.ownerKey === "rohit").totalCount, 1);
// Done task TK012 must not inflate Anjali's workload.
assert.equal(workloadByOwner.anjali, 2);
const criticalWorkload = Object.fromEntries(
  buildOwnerWorkload(tasks, (task) => task.priority === "critical").map(
    (row) => [row.ownerKey, row.openCount],
  ),
);
assert.deepEqual(criticalWorkload, {
  vikram: 3,
  sunita: 2,
  anjali: 1,
  sanjay: 1,
  prakash: 0,
  tanvi: 0,
  rohit: 0,
});

// --- due-date buckets and week boundary (demo today Mon 30 Nov 2026)
assert.deepEqual(
  DUE_BUCKETS.map((bucket) => bucket.key),
  ["overdue", "today", "this_week", "later", "no_date"],
);
assert.equal(getDueWeekEnd("2026-11-30"), "2026-12-06");
const due = buildDueBuckets(tasks);
const dueIds = Object.fromEntries(
  due.map((bucket) => [bucket.key, bucket.tasks.map((task) => task.task_id)]),
);
assert.equal(dueIds.overdue.length, 3);
assert.ok(dueIds.overdue.includes("TK007") && dueIds.overdue.includes("TK008"));
assert.equal(dueIds.today.length, 7);
assert.deepEqual(dueIds.this_week, ["TK014", "TK003"]);
assert.deepEqual(dueIds.later, ["TK011", "TK010", "TK013"]);
assert.deepEqual(dueIds.no_date, ["TK009"]);
assert.equal(due.reduce((sum, bucket) => sum + bucket.tasks.length, 0), tasks.length);
assert.equal(getDueBucketKey({ dueDate: "2026-11-29" }), "overdue");
assert.equal(getDueBucketKey({ dueDate: "2026-11-30" }), "today");
assert.equal(getDueBucketKey({ dueDate: "2026-12-06" }), "this_week");
assert.equal(getDueBucketKey({ dueDate: "2026-12-07" }), "later");
assert.equal(getDueBucketKey({ dueDate: null }), "no_date");

// --- tab counts and workload update when a task is created from mail (TK101)
const created = {
  task_id: "TK101",
  title: "Mail follow-up",
  owner: "Vikram Shekhawat",
  ownerKey: "vikram",
  dueDate: "2026-11-30",
  status: "not_started",
  priority: "high",
  sourceIds: ["E006"],
};
const withCreated = [...tasks, created];
assert.equal(getTabCounts(withCreated).mine, 7);
assert.equal(getTabCounts(withCreated).team, 10);
assert.equal(getTabCounts(withCreated).all, 17);
assert.equal(
  buildBoard(withCreated).find((column) => column.key === "not_started").tasks.length,
  8,
);
assert.equal(
  buildOwnerWorkload(withCreated).find((row) => row.ownerKey === "vikram").openCount,
  7,
);

// --- decision-clearing tasks exist and start open
assert.notEqual(tasks.find((task) => task.task_id === "TK002").status, "done");
assert.notEqual(tasks.find((task) => task.task_id === "TK005").status, "done");

console.log(
  "Tasks check PASSED — board columns, workload (open only), due buckets, filters and TK101 counts verified.",
);
