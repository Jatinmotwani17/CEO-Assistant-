#!/usr/bin/env node
/**
 * Assert-based self-check for the Dashboard derived models.
 * Reads only curated data under frontend/src/data; no ground_truth access.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildCompanyKpis,
  buildInitiativesModel,
  buildMaintenanceSummary,
  buildNeedsYouItems,
  buildProductionSummary,
  buildProductionTrend,
  buildReceivablesSummary,
  buildScheduleSummary,
  buildSteelPriceModel,
} from "../src/features/dashboard/dashboardMetrics.js";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(scriptDir, "..", "src", "data");
const read = (file) => JSON.parse(fs.readFileSync(path.join(dataDir, file), "utf8"));
const sumBy = (rows, key) => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);
const close = (a, b, tolerance = 0.01) => assert.ok(Math.abs(a - b) <= tolerance, `${a} !≈ ${b}`);

const productionRows = read("plantDailyProduction.json");
const allProduction = buildProductionSummary(productionRows, "all");
assert.equal(allProduction.lines.length, 5);
assert.equal(allProduction.period.start, "2026-11-01");
assert.equal(allProduction.period.end, "2026-11-28");
close(allProduction.totals.plan, sumBy(productionRows, "plan_tonnes"));
close(allProduction.totals.actual, sumBy(productionRows, "actual_tonnes"));
assert.equal(buildProductionSummary(productionRows, "Chakan").lines.length, 3);
assert.equal(buildProductionSummary(productionRows, "Rajkot").lines.length, 2);
const fl2 = allProduction.lines.find((line) => line.line === "FL-2");
assert.equal(fl2.plant, "Chakan");
close(fl2.attainmentPct, 67.84, 0.05);
close(fl2.oeePct, 49.3, 0.1);
assert.equal(fl2.downtimeMin, 7956);

const trend = buildProductionTrend(productionRows, "all", "oee");
assert.equal(trend.data.length, 28);
assert.deepEqual(trend.plants, ["Chakan", "Rajkot"]);
assert.equal(trend.data[0].Chakan, null);
assert.ok(trend.data.find((row) => row.date === "2026-11-16").Chakan > 0);
assert.ok(buildProductionTrend(productionRows, "all", "downtime").data[0].Chakan >= 0);

const receivables = buildReceivablesSummary(read("plantReceivables.json"));
assert.equal(receivables.asOn, "2026-11-15");
close(receivables.total, 98.1);
close(receivables.buckets.reduce((total, bucket) => total + bucket.value, 0), receivables.total);
assert.equal(receivables.buckets.length, 4);
assert.equal(receivables.postSnapshot.length, 1);
assert.match(receivables.postSnapshot[0].note, /Rs 3\.10 Cr on 27 Nov/);
assert.deepEqual(receivables.postSnapshot[0].sourceIds, ["S019"]);

const steel = buildSteelPriceModel(read("plantSteelPrices.json"));
assert.deepEqual(steel.grades, ["42CrMo4", "20MnCr5"]);
assert.equal(steel.actualMonths.length, 5);
assert.equal(steel.offers.length, 5);
assert.ok(steel.months.includes("2026-12"));
assert.ok(!steel.actualMonths.includes("2026-12"));

const schedule = buildScheduleSummary(read("plantCustomerSchedule.json"));
assert.equal(schedule.asOn, "2026-11-28");
assert.equal(schedule.items.length, 5);
assert.equal(schedule.items.find((item) => item.partNo === "KT-SA-5520").statusKind, "medium");
assert.equal(schedule.items.find((item) => item.partNo === "VM-SK-4471").statusKind, "high");
close(schedule.items.find((item) => item.partNo === "VM-SK-4471").pct, 83.16, 0.05);

const maintenance = buildMaintenanceSummary(
  read("plantPmSchedule.json"),
  read("plantDieLife.json"),
);
assert.equal(maintenance.pm.total, 9);
assert.equal(maintenance.pm.segments.reduce((total, segment) => total + segment.count, 0), 9);
assert.equal(maintenance.pm.overdue.length, 2);
assert.deepEqual(
  maintenance.pm.overdue.map((row) => row.pm_id).sort(),
  ["PM-FL3-LUB-11", "PM-RJK-HT2-BRN"],
);
assert.equal(maintenance.dies.total, 10);
assert.equal(maintenance.dies.overLimit, 2);
assert.equal(maintenance.dies.snapshot, "2026-11-25 18:00");
assert.ok(maintenance.dies.items[0].pct >= maintenance.dies.items[9].pct);
const withdrawnDie = maintenance.dies.items.find(
  (die) => die.dieId === "KT-CS-3105-FIN-03",
);
assert.equal(withdrawnDie.status, "Withdrawn 26 Nov");
assert.deepEqual(withdrawnDie.sourceIds, ["S018"]);
assert.ok(!maintenance.dies.items.some((die) => die.dieId === "KT-CS-3105-FIN-03" && die.status === "ACTIVE"));

const initiatives = buildInitiativesModel(read("initiatives.json"));
assert.equal(initiatives.projects.length, 4);
assert.equal(initiatives.achievements.length, 3);
const erp = initiatives.projects.find((project) => project.type === "erp");
assert.equal(erp.progress.sample, true);
assert.equal(erp.progress.label, "Sample");
assert.equal(erp.progress.pct, 45);
assert.ok(erp.sourceIds.includes("C033"));
assert.ok(!initiatives.projects.some((project) => project.type !== "erp" && project.progress?.sample));
const fl4 = initiatives.projects.find((project) => project.id === "INIT_FL4");
assert.equal(fl4.doneCount, 1);
assert.equal(fl4.totalCount, 4);
assert.equal(fl4.derivedPct, 25);

const kpis = buildCompanyKpis(read("company.json"));
assert.deepEqual(
  kpis.map((kpi) => kpi.value),
  ["Rs 301 Cr", "13.9%", "Rs 588 Cr"],
);
assert.match(kpis[1].helper, /15\.2%/);

const tasks = read("tasks.json");
assert.equal(tasks.find((task) => task.task_id === "TK009").status, "done");
const calendar = read("calendar.json");
const needs = buildNeedsYouItems({
  pendingDecisions: read("mailThreads.json").filter(
    (thread) => thread.threadId === "T-HARTMANN-PRICE" || thread.threadId === "T-STEEL" || thread.threadId === "T-MPCB",
  ),
  deadlinesToday: read("deadlines.json").filter((deadline) => deadline.date === "2026-11-30"),
  tasks,
  calendarEvents: calendar,
  today: "2026-11-30",
});
assert.equal(needs.find((item) => item.kind === "decisions").title, "3 CEO decisions");
assert.equal(needs.find((item) => item.kind === "deadlines").title, "5 deadlines today");
assert.equal(needs.find((item) => item.kind === "overdue").title, "2 overdue tasks");
assert.match(needs.find((item) => item.kind === "overdue").meta, /^7 due today · open tasks only$/);
const sampleMeeting = needs.find((item) => item.kind === "sample-meeting");
assert.equal(sampleMeeting.title, "13:00 Vajra Motors commercial review");
assert.equal(sampleMeeting.meta, "Sample client meeting");
assert.equal(sampleMeeting.sample, true);
assert.match(sampleMeeting.href, /\/calendar\?event=C036/);
const sampleEvent = calendar.find((event) => event.event_id === "C036");
assert.equal(sampleEvent.sample, true);
assert.equal(sampleEvent.label, "Sample");
assert.equal(sampleEvent.start, "2026-11-30T13:00:00+05:30");

console.log("Dashboard check PASSED — derived metrics, sample labels and open-task counts verified.");
