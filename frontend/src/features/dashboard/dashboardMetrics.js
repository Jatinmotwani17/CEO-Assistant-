/**
 * Pure derived models for the Dashboard. Inputs come from @/services so no
 * component or JSON file is imported here; this keeps every calculation
 * testable without rendering React.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const num = (value) => (Number.isFinite(value) ? value : null);
const sum = (values) => values.reduce((total, value) => total + (num(value) ?? 0), 0);
const mean = (values) => {
  const finite = values.map(num).filter((value) => value !== null);
  return finite.length ? sum(finite) / finite.length : null;
};

function periodOf(rows) {
  const dates = rows.map((row) => row.date).filter(Boolean).sort();
  return { start: dates[0] ?? null, end: dates[dates.length - 1] ?? null };
}

export function monthLabel(monthKey) {
  const [year, month] = String(monthKey ?? "").split("-").map(Number);
  if (!year || !month) return String(monthKey ?? "");
  return `${MONTHS[month - 1] ?? month} ${String(year).slice(-2)}`;
}

export function buildProductionSummary(rows, plant = "all") {
  const filtered = rows.filter((row) => plant === "all" || row.plant === plant);
  const groups = new Map();
  for (const row of filtered) {
    if (!groups.has(row.line)) groups.set(row.line, []);
    groups.get(row.line).push(row);
  }
  const lines = [...groups.entries()].map(([line, lineRows]) => {
    const plan = sum(lineRows.map((row) => row.plan_tonnes));
    const actual = sum(lineRows.map((row) => row.actual_tonnes));
    return {
      line,
      plant: lineRows[0]?.plant ?? "",
      plan,
      actual,
      attainmentPct: plan > 0 ? (actual / plan) * 100 : null,
      oeePct: mean(lineRows.map((row) => row.oee_pct)),
      oeeDays: lineRows.filter((row) => num(row.oee_pct) !== null).length,
      downtimeMin: sum(lineRows.map((row) => row.downtime_min)),
      rejectionPct: mean(lineRows.map((row) => row.rejection_pct)),
      rejectionDays: lineRows.filter((row) => num(row.rejection_pct) !== null).length,
    };
  });

  const plan = sum(filtered.map((row) => row.plan_tonnes));
  const actual = sum(filtered.map((row) => row.actual_tonnes));
  return {
    plant,
    plants: [...new Set(rows.map((row) => row.plant))],
    period: periodOf(filtered),
    lines,
    totals: {
      plan,
      actual,
      attainmentPct: plan > 0 ? (actual / plan) * 100 : null,
      oeePct: mean(filtered.map((row) => row.oee_pct)),
      downtimeMin: sum(filtered.map((row) => row.downtime_min)),
      rejectionPct: mean(filtered.map((row) => row.rejection_pct)),
    },
  };
}

export function buildProductionTrend(rows, plant, metric) {
  const filtered = rows.filter((row) => plant === "all" || row.plant === plant);
  const dates = [...new Set(filtered.map((row) => row.date))].sort();
  const plants = [...new Set(filtered.map((row) => row.plant))];
  const data = dates.map((date) => {
    const entry = { date };
    for (const plantName of plants) {
      const dayRows = filtered.filter((row) => row.date === date && row.plant === plantName);
      if (metric === "downtime") entry[plantName] = sum(dayRows.map((row) => row.downtime_min));
      else if (metric === "rejection") entry[plantName] = mean(dayRows.map((row) => row.rejection_pct));
      else entry[plantName] = mean(dayRows.map((row) => row.oee_pct));
    }
    return entry;
  });
  return { plants, data };
}

export function buildReceivablesSummary(rows) {
  const buckets = [
    { key: "not_due_0_30", label: "0–30 days", value: sum(rows.map((row) => row.not_due_0_30)) },
    { key: "d31_60", label: "31–60 days", value: sum(rows.map((row) => row.d31_60)) },
    { key: "d61_90", label: "61–90 days", value: sum(rows.map((row) => row.d61_90)) },
    { key: "above_90", label: "Above 90 days", value: sum(rows.map((row) => row.above_90)) },
  ];
  return {
    asOn: rows[0]?.as_on ?? null,
    total: sum(rows.map((row) => row.total_inr_cr)),
    buckets,
    customers: rows.map((row) => ({
      recordId: row.record_id,
      customer: row.customer,
      total: num(row.total_inr_cr) ?? 0,
      not_due_0_30: num(row.not_due_0_30) ?? 0,
      d31_60: num(row.d31_60) ?? 0,
      d61_90: num(row.d61_90) ?? 0,
      above_90: num(row.above_90) ?? 0,
      remarks: row.remarks ?? null,
    })),
    postSnapshot: rows
      .map((row) => (row.post_snapshot ? { ...row.post_snapshot, customer: row.customer } : null))
      .filter(Boolean),
  };
}

export function buildSteelPriceModel(rows) {
  const actualRows = rows.filter((row) => row.status === "actual");
  const grades = [...new Set(actualRows.map((row) => row.grade))];
  const actualMonths = [...new Set(actualRows.map((row) => row.month))].sort();
  const offerMonths = [...new Set(rows.filter((row) => row.status !== "actual").map((row) => row.month))].sort();
  const months = [...new Set([...actualMonths, ...offerMonths])].sort();
  const actualSeries = actualMonths.map((month) => {
    const entry = { month, monthLabel: monthLabel(month) };
    for (const grade of grades) {
      const hit = actualRows.find((row) => row.month === month && row.grade === grade);
      entry[grade] = num(hit?.base_price_inr_per_tonne);
    }
    return entry;
  });
  const offers = rows
    .filter((row) => row.status !== "actual")
    .map((row) => ({
      id: row.record_id,
      month: row.month,
      monthLabel: monthLabel(row.month),
      supplier: row.supplier,
      grade: row.grade,
      price: num(row.base_price_inr_per_tonne),
      status: row.status,
    }));
  return { grades, actualMonths, months, actualSeries, offers };
}

export function scheduleStatusKind(status = "") {
  if (/^at risk/i.test(status)) return "high";
  if (/^closed late/i.test(status)) return "medium";
  if (/^on track/i.test(status)) return "low";
  return "neutral";
}

export function buildScheduleSummary(rows) {
  return {
    asOn: rows[0]?.as_on ?? null,
    items: rows.map((row) => {
      const scheduleQty = num(row.schedule_qty) ?? 0;
      const dispatchedQty = num(row.dispatched_qty) ?? 0;
      return {
        recordId: row.record_id,
        customer: row.customer,
        partNo: row.part_no,
        part: row.part,
        scheduleQty,
        dispatchedQty,
        pct: scheduleQty > 0 ? (dispatchedQty / scheduleQty) * 100 : 0,
        dueDate: row.due_date ?? null,
        status: row.status ?? "",
        statusKind: scheduleStatusKind(row.status),
      };
    }),
  };
}

const PM_GROUPS = [
  { key: "overdue", label: "Overdue", match: (value) => value === "OVERDUE" },
  { key: "scheduled", label: "Scheduled", match: (value) => value === "SCHEDULED" },
  { key: "done", label: "Done", match: (value) => value === "DONE" },
  { key: "doneLate", label: "Done late", match: (value) => value === "DONE LATE" },
  { key: "breakdown", label: "Breakdown repair", match: (value) => value === "DONE AS BREAKDOWN REPAIR" },
];

export function buildMaintenanceSummary(pmRows, dieRows) {
  const segments = PM_GROUPS.map((group) => ({
    key: group.key,
    label: group.label,
    count: pmRows.filter((row) => group.match(String(row.status ?? "").toUpperCase())).length,
  }));
  const overdue = pmRows
    .filter((row) => String(row.status ?? "").toUpperCase() === "OVERDUE")
    .sort((a, b) => String(a.due_date ?? "").localeCompare(String(b.due_date ?? "")));
  const dies = dieRows
    .map((row) => ({
      dieId: row.die_id,
      snapshot: row.snapshot ?? null,
      line: row.line,
      partNo: row.part_no,
      part: row.part,
      stage: row.stage,
      limit: num(row.life_limit_strokes) ?? 0,
      strokesDone: num(row.strokes_done) ?? 0,
      pct: num(row.pct_of_life) ?? 0,
      status: row.status ?? "",
      control: row.control ?? "",
      sourceIds: row.sourceIds ?? [],
    }))
    .sort((a, b) => b.pct - a.pct);
  return {
    pm: {
      snapshot: pmRows[0]?.snapshot ?? null,
      total: pmRows.length,
      segments,
      overdue,
    },
    dies: {
      snapshot: dieRows[0]?.snapshot ?? null,
      total: dies.length,
      overLimit: dies.filter((die) => die.pct > 100).length,
      items: dies,
    },
  };
}

export function buildInitiativesModel(initiatives) {
  const projects = initiatives
    .filter((item) => item.type === "project" || item.type === "erp")
    .map((item) => {
      const milestones = item.milestones ?? [];
      const doneCount = milestones.filter((milestone) => milestone.done === true).length;
      return {
        ...item,
        milestones,
        doneCount,
        totalCount: milestones.length,
        derivedPct: milestones.length ? Math.round((doneCount / milestones.length) * 100) : null,
      };
    });
  return {
    projects,
    achievements: initiatives.filter((item) => item.type === "achievement"),
  };
}

export function buildCompanyKpis(company) {
  const q2 = company?.q2_fy27 ?? {};
  const money = (value) => (Number.isFinite(value) ? `Rs ${value} Cr` : "—");
  return [
    {
      id: "q2-revenue",
      label: "Q2 FY27 revenue",
      value: money(q2.revenue_inr_cr),
      helper: "Quarter ended Sep 2026",
    },
    {
      id: "q2-ebitda",
      label: "Q2 FY27 EBITDA",
      value: Number.isFinite(q2.ebitda_pct) ? `${q2.ebitda_pct}%` : "—",
      helper: Number.isFinite(q2.ebitda_pct_q2_fy26)
        ? `vs ${q2.ebitda_pct_q2_fy26}% in Q2 FY26`
        : "Prior-year comparison unavailable",
    },
    {
      id: "h1-revenue",
      label: "H1 FY27 revenue",
      value: money(q2.h1_revenue_inr_cr),
      helper: "Half year ended Sep 2026",
    },
  ];
}

const DECISION_LABELS = {
  "T-HARTMANN-PRICE": "Hartmann quote",
  "T-STEEL": "Steel offer",
  "T-MPCB": "MPCB consent",
};

function startTimeOf(iso) {
  const match = String(iso ?? "").match(/T(\d{2}:\d{2})/);
  return match ? match[1] : "";
}

export function buildNeedsYouItems({ pendingDecisions = [], deadlinesToday = [], tasks = [], calendarEvents = [], today }) {
  const items = [];
  if (pendingDecisions.length > 0) {
    items.push({
      id: "decisions",
      kind: "decisions",
      title: `${pendingDecisions.length} CEO decision${pendingDecisions.length === 1 ? "" : "s"}`,
      meta: pendingDecisions
        .map((thread) => DECISION_LABELS[thread.threadId] ?? thread.actionRequired ?? thread.subject)
        .slice(0, 3)
        .join(" · "),
      href: "/mail",
      tone: "high",
    });
  }
  if (deadlinesToday.length > 0) {
    items.push({
      id: "deadlines",
      kind: "deadlines",
      title: `${deadlinesToday.length} deadline${deadlinesToday.length === 1 ? "" : "s"} today`,
      meta: "Due today · open in Tasks for linked tasks",
      href: "/tasks",
      tone: "medium",
    });
  }
  const openTasks = tasks.filter((task) => task.status !== "done");
  const overdue = openTasks.filter((task) => task.dueDate && task.dueDate < today);
  const dueToday = openTasks.filter((task) => task.dueDate === today);
  if (overdue.length > 0 || dueToday.length > 0) {
    items.push({
      id: "tasks",
      kind: "overdue",
      title: `${overdue.length} overdue task${overdue.length === 1 ? "" : "s"}`,
      meta: `${dueToday.length} due today · open tasks only`,
      href: "/tasks",
      tone: overdue.length > 0 ? "critical" : "high",
    });
  }
  for (const event of calendarEvents) {
    const dateKey = String(event.start ?? "").slice(0, 10);
    if (dateKey !== today || event.sample !== true) continue;
    items.push({
      id: `sample-${event.event_id}`,
      kind: "sample-meeting",
      title: `${startTimeOf(event.start)} ${String(event.title).replace(/\s+-\s+/g, " ")}`,
      meta: "Sample client meeting",
      href: `/calendar?event=${event.event_id}&date=${today}&view=day`,
      tone: "neutral",
      sample: true,
    });
  }
  return items;
}
