"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  ChevronDown,
  CircleCheck,
  Inbox,
  TriangleAlert,
  Video,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/LoadingState";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SourceChip } from "@/components/ui/SourceChip";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useWorkspace } from "@/features/workspace/WorkspaceProvider";
import {
  getCalendarEvents,
  getCompany,
  getDeadlines,
  getInitiatives,
  getPlantData,
} from "@/services";
import { DEMO_TODAY } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/cn";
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
} from "./dashboardMetrics";
import {
  PmStatusDonut,
  ProductionPlanChart,
  ProductionTrendChart,
  ReceivablesAgeingChart,
  SteelPriceChart,
} from "./DashboardCharts";

const PLANT_OPTIONS = [
  { value: "all", label: "All plants" },
  { value: "Chakan", label: "Chakan" },
  { value: "Rajkot", label: "Rajkot" },
];

const TREND_OPTIONS = [
  { value: "oee", label: "OEE" },
  { value: "downtime", label: "Downtime" },
  { value: "rejection", label: "Rejection" },
];

const TREND_LABELS = {
  oee: "OEE",
  downtime: "Downtime",
  rejection: "Rejection",
};

const NEEDS_ICONS = {
  decisions: Inbox,
  deadlines: CalendarClock,
  overdue: TriangleAlert,
  "sample-meeting": Video,
};

const NEEDS_TONES = {
  high: "text-high",
  medium: "text-medium",
  critical: "text-critical",
  neutral: "text-ink-subtle",
};

const SCHEDULE_TONES = {
  high: "high",
  medium: "medium",
  low: "low",
  neutral: "neutral",
};

const SCHEDULE_LABELS = {
  high: "At risk",
  medium: "Closed late",
  low: "On track",
  neutral: "Status",
};

function readPalette() {
  if (typeof window === "undefined") return null;
  const css = getComputedStyle(document.documentElement);
  const token = (name) => css.getPropertyValue(name).trim();
  return {
    surface: token("--surface"),
    surfaceMuted: token("--surface-muted"),
    canvas: token("--canvas"),
    ink: token("--ink"),
    inkMuted: token("--ink-muted"),
    inkSubtle: token("--ink-subtle"),
    line: token("--line"),
    lineStrong: token("--line-strong"),
    accent: token("--accent"),
    accentStrong: token("--accent-strong"),
    accentBright: token("--accent-bright"),
    critical: token("--critical"),
    high: token("--high"),
    medium: token("--medium"),
    low: token("--low"),
  };
}

function formatDateRange(start, end) {
  if (!start || !end) return "";
  return `${formatDate(start, { year: false })} – ${formatDate(end)}`;
}

function formatSnapshot(value) {
  const [date, time] = String(value ?? "").split(" ");
  if (!date) return "";
  return time ? `${formatDate(date)} · ${time}` : formatDate(date);
}

function formatPct(value, digits = 1) {
  return Number.isFinite(value) ? `${value.toFixed(digits)}%` : "—";
}

function formatHours(minutes) {
  return Number.isFinite(minutes) ? `${(minutes / 60).toFixed(1)} h` : "—";
}

function attainmentTone(value) {
  if (!Number.isFinite(value)) return "bg-ink-subtle/40";
  if (value >= 90) return "bg-low";
  if (value >= 78) return "bg-medium";
  return "bg-critical";
}

function dieTone(die) {
  if (/^(withdrawn|scrapped)/i.test(die.status) || die.pct > 100) return "bg-critical";
  if (die.pct >= 90) return "bg-medium";
  return "bg-accent";
}

function dieBadgeTone(die) {
  if (/^(withdrawn|scrapped)/i.test(die.status)) return "critical";
  if (die.pct > 100) return "critical";
  if (die.pct >= 90) return "medium";
  return "low";
}

function dieStatusLabel(status) {
  const raw = String(status ?? "");
  if (/^scrapped/i.test(raw)) return raw.replace(/^scrapped/i, "Scrapped");
  if (/^withdrawn/i.test(raw)) return raw.replace(/^withdrawn/i, "Withdrawn");
  if (/^active$/i.test(raw)) return "Active";
  return raw;
}

function Meter({ value, tone = "bg-accent", className }) {
  const width = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      aria-hidden="true"
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-muted", className)}
    >
      <div className={cn("h-full rounded-full", tone)} style={{ width: `${width}%` }} />
    </div>
  );
}

function NeedsYouStrip({ items }) {
  if (items.length === 0) return null;
  return (
    <section aria-label="Needs you today" className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="datum-mark" aria-hidden="true" />
        <h2 className="font-mono text-[11px] font-medium leading-4 text-ink-muted">
          Needs you today
        </h2>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {items.map((item) => {
          const Icon = NEEDS_ICONS[item.kind] ?? Inbox;
          return (
            <Link
              key={item.id}
              href={item.href}
              className="group flex min-h-[68px] min-w-[228px] flex-1 basis-0 items-start gap-2.5 rounded-card border border-line bg-surface px-3.5 py-3 transition-colors duration-150 hover:border-line-strong hover:bg-surface-muted/40 md:min-w-0"
            >
              <Icon
                size={16}
                aria-hidden="true"
                className={cn("mt-0.5 shrink-0", NEEDS_TONES[item.tone] ?? NEEDS_TONES.neutral)}
              />
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  <span className="text-secondary font-medium text-ink">{item.title}</span>
                  {item.sample ? (
                    <SourceChip id="Sample" type="sample" sample interactive={false} />
                  ) : null}
                </span>
                <span className="mt-1 block text-meta text-ink-muted">{item.meta}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Dashboard — company-wide operating view for Aravali.
 * All figures are derived from curated data read through @/services; the only
 * illustrative value is the Sample ERP progress bar, labelled in the card.
 */
export function Dashboard() {
  const today = DEMO_TODAY;
  const todayLabel = formatDate(today, { weekday: true, year: true });
  const { pendingDecisions, tasks, mailBadgeCount, tasksBadgeCount } = useWorkspace();

  const [loading, setLoading] = useState(true);
  const [palette] = useState(readPalette);
  const [plantFilter, setPlantFilter] = useState("all");
  const [trendMetric, setTrendMetric] = useState("oee");
  const [showAllDies, setShowAllDies] = useState(false);
  const [openProjects, setOpenProjects] = useState({});

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 250);
    return () => window.clearTimeout(timer);
  }, []);

  if (loading || !palette) {
    return (
      <AppShell badges={{ mail: mailBadgeCount, tasks: tasksBadgeCount }}>
        <div className="space-y-6">
          <PageHeader
            eyebrow={`Company view · ${todayLabel} IST`}
            title="Dashboard"
            description="Company-wide production, money, maintenance and project view for the MD & CEO."
          />
          <LoadingState variant="cards" label="Loading dashboard" />
          <LoadingState variant="list" rows={5} label="Loading dashboard lists" />
        </div>
      </AppShell>
    );
  }

  const company = getCompany();
  const plantData = getPlantData();
  const production = buildProductionSummary(plantData.production, plantFilter);
  const trend = buildProductionTrend(plantData.production, plantFilter, trendMetric);
  const receivables = buildReceivablesSummary(plantData.receivables);
  const steel = buildSteelPriceModel(plantData.steelPrices);
  const schedule = buildScheduleSummary(plantData.customerSchedule);
  const maintenance = buildMaintenanceSummary(plantData.pmSchedule, plantData.dieLife);
  const initiatives = buildInitiativesModel(getInitiatives());
  const kpis = buildCompanyKpis(company);
  const deadlinesToday = getDeadlines({ date: today });
  const needsYou = buildNeedsYouItems({
    pendingDecisions,
    deadlinesToday,
    tasks,
    calendarEvents: getCalendarEvents(),
    today,
  });

  return (
    <AppShell badges={{ mail: mailBadgeCount, tasks: tasksBadgeCount }}>
      <div className="space-y-5 md:space-y-6">
        <PageHeader
          eyebrow={`Company view · ${todayLabel} IST`}
          title="Dashboard"
          description="Company-wide production, money, maintenance and project view for the MD & CEO. Sample data only; nothing is sent or saved."
        />

        <NeedsYouStrip items={needsYou} />

        <section
          aria-label="Company KPIs"
          className="grid grid-cols-3 gap-px overflow-hidden rounded-card border border-line bg-line"
        >
          {kpis.map((kpi) => (
            <StatCard
              key={kpi.id}
              label={kpi.label}
              value={kpi.value}
              helper={kpi.helper}
              className="h-full"
            />
          ))}
        </section>

        {/* PRODUCTION */}
        <section aria-labelledby="production-heading" className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="datum-mark self-center" aria-hidden="true" />
              <h2 id="production-heading" className="text-heading text-ink">
                Production
              </h2>
              <span className="font-mono text-meta text-ink-subtle">
                {formatDateRange(production.period.start, production.period.end)}
              </span>
            </div>
            <SegmentedControl
              ariaLabel="Plant filter"
              options={PLANT_OPTIONS}
              value={plantFilter}
              onChange={setPlantFilter}
              className="self-start sm:self-auto"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-12">
            <SectionCard
              className="h-full xl:col-span-7"
              title="Plan vs actual"
              description="Tonnes by line · 1–28 Nov 2026"
            >
              {production.lines.length > 0 ? (
                <ProductionPlanChart lines={production.lines} colors={palette} />
              ) : (
                <p className="text-secondary text-ink-muted">No production rows for this plant.</p>
              )}
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-3">
                <span className="text-meta text-ink-muted">
                  Plan {production.totals.plan.toLocaleString("en-IN")} t · Actual{" "}
                  {production.totals.actual.toLocaleString("en-IN", {
                    maximumFractionDigits: 1,
                  })}{" "}
                  t
                </span>
                <span className="font-mono text-[11px] text-ink tabular-nums">
                  {formatPct(production.totals.attainmentPct)} attainment
                </span>
              </div>
            </SectionCard>

            <SectionCard
              className="h-full xl:col-span-5"
              title="Line health"
              description="Period attainment, OEE, downtime and rejection"
            >
              <div className="space-y-3">
                {production.lines.map((line) => (
                  <div key={line.line} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex min-w-0 items-baseline gap-2">
                        <span className="font-mono text-[11px] text-ink-muted">{line.line}</span>
                        <span className="truncate text-meta text-ink-subtle">{line.plant}</span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-ink tabular-nums">
                        {formatPct(line.attainmentPct)} plan
                      </span>
                    </div>
                    <Meter value={line.attainmentPct} tone={attainmentTone(line.attainmentPct)} />
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-meta text-ink-muted tabular-nums">
                      <span>
                        OEE <span className="text-ink">{formatPct(line.oeePct)}</span>
                      </span>
                      <span>
                        Downtime <span className="text-ink">{formatHours(line.downtimeMin)}</span>
                      </span>
                      <span>
                        Reject <span className="text-ink">{formatPct(line.rejectionPct, 2)}</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard
              className="h-full xl:col-span-12"
              title={`Production trend · ${TREND_LABELS[trendMetric]}`}
              description="Daily by plant · 1–28 Nov 2026"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <SegmentedControl
                  ariaLabel="Production trend metric"
                  options={TREND_OPTIONS}
                  value={trendMetric}
                  onChange={setTrendMetric}
                />
                <span className="text-meta text-ink-subtle">
                  {trendMetric === "oee" && "Mean OEE % of reported lines"}
                  {trendMetric === "downtime" && "Total downtime minutes"}
                  {trendMetric === "rejection" && "Mean rejection % of reported lines"}
                </span>
              </div>
              <ProductionTrendChart
                data={trend.data}
                plants={trend.plants}
                metric={trendMetric}
                colors={palette}
              />
            </SectionCard>
          </div>
        </section>

        {/* MONEY */}
        <div className="grid gap-4 xl:grid-cols-3">
          <SectionCard
            className="h-full"
            title="Receivables ageing"
            description={`As on ${formatDate(receivables.asOn)}`}
          >
            <ReceivablesAgeingChart customers={receivables.customers} colors={palette} />
            <div className="mt-2 flex items-baseline justify-between gap-2 border-t border-line pt-3">
              <span className="text-meta text-ink-muted">Total outstanding</span>
              <span className="font-mono text-secondary text-ink tabular-nums">
                Rs {receivables.total.toFixed(1)} Cr
              </span>
            </div>
            {receivables.postSnapshot.map((note) => (
              <div
                key={note.customer}
                className="mt-3 space-y-1.5 border-t border-line pt-3 text-meta text-ink-muted"
              >
                <p>{note.note}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(note.sourceIds ?? []).map((id) => (
                    <SourceChip key={id} id={id} />
                  ))}
                </div>
              </div>
            ))}
          </SectionCard>

          <SectionCard
            className="h-full"
            title="Steel price trend"
            description="Suryadeep actuals, Rs/tonne · Jul–Nov 2026"
          >
            <SteelPriceChart model={steel} colors={palette} />
            <p className="mt-2 text-meta text-ink-subtle">
              Dec markers are offers or quotes, not actual prices.
            </p>
          </SectionCard>

          <SectionCard
            className="h-full"
            title="Schedule vs dispatched"
            description={`As on ${formatDate(schedule.asOn)} · Nov 2026`}
          >
            <div className="space-y-4">
              {schedule.items.map((item) => (
                <div key={item.recordId}>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="min-w-0 text-secondary font-medium text-ink">
                      {item.partNo}{" "}
                      <span className="font-normal text-ink-muted">· {item.part}</span>
                    </p>
                    <span className="shrink-0 font-mono text-[11px] text-ink tabular-nums">
                      {Math.round(item.pct)}%
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-meta text-ink-subtle">
                    <span className="truncate">{item.customer}</span>
                    <span className="shrink-0 font-mono tabular-nums">
                      {item.dispatchedQty.toLocaleString("en-IN")} /{" "}
                      {item.scheduleQty.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <Meter
                    value={item.pct}
                    tone={
                      item.statusKind === "high"
                        ? "bg-critical"
                        : item.statusKind === "medium"
                          ? "bg-medium"
                          : item.statusKind === "low"
                            ? "bg-low"
                            : "bg-accent"
                    }
                    className="mt-1.5"
                  />
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
                    <span title={item.status}>
                      <StatusBadge
                        label={SCHEDULE_LABELS[item.statusKind] ?? SCHEDULE_LABELS.neutral}
                        tone={SCHEDULE_TONES[item.statusKind] ?? "neutral"}
                      />
                    </span>
                    <span className="font-mono text-meta text-ink-subtle">
                      due {formatDate(item.dueDate, { year: false })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>

        {/* MAINTENANCE & DIE LIFE */}
        <div className="grid gap-4 xl:grid-cols-12">
          <SectionCard
            className="h-full xl:col-span-5"
            title="Maintenance health"
            description={`PM snapshot ${formatDate(maintenance.pm.snapshot)}`}
          >
            <PmStatusDonut
              segments={maintenance.pm.segments}
              total={maintenance.pm.total}
              colors={palette}
            />
            {maintenance.pm.overdue.length > 0 ? (
              <div className="mt-4 border-t border-line pt-3">
                <p className="flex items-center gap-1.5 text-meta font-medium text-ink">
                  <TriangleAlert size={14} aria-hidden="true" className="text-critical" />
                  Overdue
                </p>
                <ul className="mt-2 space-y-2">
                  {maintenance.pm.overdue.map((row) => (
                    <li
                      key={row.pm_id}
                      className="flex flex-wrap items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-secondary font-medium text-ink">{row.equipment}</p>
                        <p className="text-meta text-ink-muted">
                          {row.task} · due {formatDate(row.due_date, { year: false })}
                        </p>
                      </div>
                      <SourceChip id={row.pm_id} interactive={false} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </SectionCard>

          <SectionCard
            className="h-full xl:col-span-7"
            title="Die life"
            description={`Snapshot ${formatSnapshot(maintenance.dies.snapshot)} · ${maintenance.dies.overLimit} over limit`}
          >
            <div id="die-life-list" className="grid gap-x-6 gap-y-4 md:grid-cols-2">
              {maintenance.dies.items.map((die, index) => (
                <div
                  key={die.dieId}
                  className={cn(
                    "min-w-0 space-y-1.5",
                    !showAllDies && index >= 3 && "hidden md:block",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate font-mono text-[11px] text-ink-muted">{die.dieId}</p>
                    <p
                      className={cn(
                        "shrink-0 font-mono text-[11px] tabular-nums",
                        die.pct > 100 ? "text-critical" : "text-ink",
                      )}
                    >
                      {die.pct.toFixed(1)}%
                    </p>
                  </div>
                  <p className="text-meta text-ink-subtle">
                    {die.partNo} · {die.part} · {die.line}
                  </p>
                  <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {die.strokesDone.toLocaleString("en-IN")} /{" "}
                    {die.limit.toLocaleString("en-IN")} strokes
                  </p>
                  <Meter value={die.pct} tone={dieTone(die)} />
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <StatusBadge label={dieStatusLabel(die.status)} tone={dieBadgeTone(die)} />
                    {die.sourceIds.map((id) => (
                      <SourceChip key={id} id={id} interactive={false} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 md:hidden">
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => setShowAllDies((current) => !current)}
                aria-expanded={showAllDies}
                aria-controls="die-life-list"
              >
                {showAllDies
                  ? "Show top 3"
                  : `Show all ${maintenance.dies.items.length} dies`}
              </Button>
            </div>
          </SectionCard>
        </div>

        {/* PROJECTS & ACHIEVEMENTS */}
        <SectionCard
          title="Projects in motion"
          count={initiatives.projects.length}
          description="Source-linked initiatives; the ERP progress bar is illustrative and labelled Sample."
        >
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {initiatives.projects.map((project) => {
              const nextMilestone = project.milestones.find((milestone) => !milestone.done);
              const progress = project.progress;
              const progressPct = progress?.sample ? progress.pct : project.derivedPct;
              const isOpen = Boolean(openProjects[project.id]);
              return (
                <article
                  key={project.id}
                  className="flex h-full min-w-0 flex-col rounded-card border border-line bg-canvas/25 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="mt-2 font-mono text-[11px] leading-4 text-ink-subtle">
                      {project.type === "erp" ? "ERP" : "Project"}
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      <StatusBadge label={project.status} tone="neutral" />
                      <button
                        type="button"
                        onClick={() =>
                          setOpenProjects((current) => ({
                            ...current,
                            [project.id]: !current[project.id],
                          }))
                        }
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? "Collapse" : "Expand"} ${project.title}`}
                        className="-mr-2 inline-flex size-11 items-center justify-center rounded-control text-ink-muted transition-colors duration-150 hover:bg-surface-muted hover:text-ink md:hidden"
                      >
                        <ChevronDown
                          size={16}
                          aria-hidden="true"
                          className={cn(
                            "transition-transform duration-150",
                            isOpen && "rotate-180",
                          )}
                        />
                      </button>
                    </div>
                  </div>
                  <h3 className="mt-2 text-subheading text-ink">{project.title}</h3>
                  <div className={cn("md:block", isOpen ? "block" : "hidden")}>
                    <p className="mt-1 text-meta text-ink-muted">{project.meta}</p>
                    <p className="mt-1 text-meta text-ink-subtle">
                      {project.owner}
                      {project.dueDate ? ` · due ${formatDate(project.dueDate, { year: false })}` : ""}
                    </p>
                  </div>

                  <div className="mt-auto pt-3 md:pt-4">
                    {progress?.sample ? (
                      <>
                        <div className="flex items-center justify-between gap-2 text-meta text-ink-muted">
                          <span className="flex items-center gap-1.5">
                            Progress
                            <SourceChip id="Sample" type="sample" sample interactive={false} />
                          </span>
                          <span className="font-mono text-[11px] text-ink tabular-nums">
                            {progress.pct}%
                          </span>
                        </div>
                        <Meter value={progressPct} tone="bg-accent-bright" className="mt-1.5" />
                      </>
                    ) : project.totalCount > 0 ? (
                      <>
                        <div className="flex items-center justify-between gap-2 text-meta text-ink-muted">
                          <span>
                            {project.doneCount} of {project.totalCount} milestones
                          </span>
                          <span className="font-mono text-[11px] text-ink tabular-nums">
                            {progressPct}%
                          </span>
                        </div>
                        <Meter value={progressPct} tone="bg-accent" className="mt-1.5" />
                      </>
                    ) : null}
                    {nextMilestone ? (
                      <p
                        className={cn(
                          "mt-2 text-meta text-ink-muted",
                          !isOpen && "hidden md:block",
                        )}
                      >
                        Next: {nextMilestone.label}
                        {nextMilestone.dueDate
                          ? ` · due ${formatDate(nextMilestone.dueDate, { year: false })}`
                          : ""}
                      </p>
                    ) : null}
                  </div>

                  <div
                    className={cn(
                      "mt-3 flex-wrap items-center gap-1.5",
                      isOpen ? "flex" : "hidden md:flex",
                    )}
                  >
                    {project.sourceIds.slice(0, 3).map((id) => (
                      <SourceChip key={id} id={id} />
                    ))}
                    {project.sourceIds.length > 3 ? (
                      <span className="font-mono text-[10px] text-ink-subtle">
                        +{project.sourceIds.length - 3}
                      </span>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard
          title="Recent achievements"
          count={initiatives.achievements.length}
          description="Completed outcomes with proof sources"
        >
          <ul className="grid gap-4 md:grid-cols-3">
            {initiatives.achievements.map((achievement) => (
              <li key={achievement.id} className="flex items-start gap-2.5">
                <CircleCheck
                  size={16}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-low"
                />
                <div className="min-w-0">
                  <p className="text-secondary font-medium text-ink">{achievement.title}</p>
                  <p className="mt-0.5 text-meta text-ink-muted">
                    {formatDate(achievement.date)} · {achievement.meta}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {(achievement.sourceIds ?? []).map((id) => (
                      <SourceChip key={id} id={id} />
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </AppShell>
  );
}
