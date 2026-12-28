"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Factory,
  FileText,
  Mail,
  MessageCircle,
  MessageSquare,
  Video,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { Button } from "@/components/ui/Button";
import { CeoOnlyBadge } from "@/components/ui/CeoOnlyBadge";
import { DetailSection } from "@/components/ui/DetailPanel";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PriorityBadge } from "@/components/ui/PriorityBadge";
import { SectionCard } from "@/components/ui/SectionCard";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SelectField } from "@/components/ui/SelectField";
import { SourceChip } from "@/components/ui/SourceChip";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { WarningNote } from "@/components/ui/WarningNote";
import { useToast } from "@/components/ui/Toast";
import { useWorkspace } from "@/features/workspace/WorkspaceProvider";
import { getSops, getSourceById } from "@/services";
import {
  DEMO_TODAY,
  PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { inferSourceType } from "@/lib/sources";
import { MEETING_EVENT } from "@/lib/sourceTargets";
import { cn } from "@/lib/cn";
import {
  buildBoard,
  buildDueBuckets,
  buildOwnerWorkload,
  filterTasks,
  getDueWeekEnd,
  getTabCounts,
} from "./tasksUtils";

const STATUS_OPTIONS = [
  { value: "not_started", label: TASK_STATUS_LABELS.not_started },
  { value: "in_progress", label: TASK_STATUS_LABELS.in_progress },
  { value: "blocked", label: TASK_STATUS_LABELS.blocked },
  { value: "done", label: TASK_STATUS_LABELS.done },
];

const FILTER_PRIORITY_OPTIONS = [
  { value: "all", label: "All priorities" },
  { value: "critical", label: PRIORITY_LABELS.critical },
  { value: "high", label: PRIORITY_LABELS.high },
  { value: "medium", label: PRIORITY_LABELS.medium },
  { value: "low", label: PRIORITY_LABELS.low },
];

const STATUS_DOT = {
  not_started: "bg-ink-subtle/50",
  in_progress: "bg-accent",
  blocked: "bg-critical",
  done: "bg-low",
};

const GROUP_META = {
  mail: { label: "Mail", icon: Mail },
  task: { label: "Tasks", icon: ClipboardList },
  calendar: { label: "Calendar", icon: CalendarDays },
  meeting: { label: "Meetings", icon: Video },
  chat: { label: "Chats", icon: MessageCircle },
  sms: { label: "SMS", icon: MessageSquare },
  plant: { label: "Plant", icon: Factory },
  other: { label: "Records", icon: FileText },
};

function statusTone(status) {
  if (status === "in_progress") return "accent";
  if (status === "blocked") return "critical";
  if (status === "done") return "low";
  return "neutral";
}

function timingBadge(task) {
  if (task.status === "done" || !task.dueDate) return null;
  if (task.dueDate < DEMO_TODAY) return { label: "Overdue", tone: "critical" };
  if (task.dueDate === DEMO_TODAY) return { label: "Due today", tone: "high" };
  return null;
}

function dueLabel(task) {
  return task.dueDate ? formatDate(task.dueDate) : "No date set";
}

function buildRelatedItems(task, tasks) {
  if (!task) return [];
  const items = [];
  const seen = new Set([task.task_id]);
  const ids = [...new Set([...(task.relatedIds ?? []), ...(task.sourceIds ?? [])])];
  for (const rawId of ids) {
    const id = String(rawId);
    if (seen.has(id)) continue;
    seen.add(id);
    const linkedTask = tasks.find((item) => item.task_id === id);
    if (linkedTask) {
      items.push({
        id,
        kind: "task",
        kindLabel: "Task",
        title: linkedTask.title,
        description: `${linkedTask.owner} · ${TASK_STATUS_LABELS[linkedTask.status] ?? linkedTask.status} · due ${linkedTask.dueDate ? formatDate(linkedTask.dueDate) : "No date set"}`,
        href: `/tasks?task=${linkedTask.task_id}`,
      });
      continue;
    }
    const record = getSourceById(id);
    if (!record) continue;
    const type = inferSourceType(id);
    if (type === "email") {
      items.push({
        id,
        kind: "mail",
        kindLabel: "Mail",
        title: record.subject,
        description: `From ${record.from?.name ?? "Unknown"} · ${formatDate(record.datetime, { weekday: true, year: true })}`,
        href: `/mail?thread=${record.thread_id}&email=${record.email_id}`,
      });
    } else if (type === "calendar") {
      items.push({
        id,
        kind: "calendar",
        kindLabel: "Calendar",
        title: record.title,
        description: formatDate(record.start, { weekday: true, year: true, time: true }),
        href: `/calendar?event=${record.event_id}`,
      });
    } else if (type === "meeting") {
      items.push({
        id,
        kind: "meeting",
        kindLabel: "Meeting",
        title: record.title ?? `Meeting ${id}`,
        description: formatDate(record.start, { weekday: true, year: true }),
        href: MEETING_EVENT[id] ? `/calendar?event=${MEETING_EVENT[id]}` : "/calendar",
      });
    } else if (type === "chat") {
      items.push({
        id,
        kind: "chat",
        kindLabel: "Chat",
        title: record.chat_name,
        description: "Business WhatsApp thread",
        href: "/mail",
      });
    } else if (type === "sms") {
      items.push({
        id,
        kind: "sms",
        kindLabel: "SMS",
        title: String(record.text ?? id).slice(0, 80),
        description: "Business SMS",
        href: "/mail",
      });
    } else if (type === "competitor") {
      items.push({
        id,
        kind: "other",
        kindLabel: "Competitor",
        title: record.headline ?? record.name ?? record.title ?? id,
        description: "Sample competitor record",
        href: "/competitors",
      });
    } else {
      items.push({
        id,
        kind: type === "plant" ? "plant" : "other",
        kindLabel: type === "plant" ? "Plant record" : "Record",
        title: record.title ?? record.task ?? record.label ?? id,
        description: "Linked record",
        href: null,
      });
    }
  }
  return items;
}

function buildRelatedGroups(linkedItems) {
  const groups = new Map();
  for (const item of linkedItems) {
    const meta = GROUP_META[item.kind] ?? GROUP_META.other;
    if (!groups.has(item.kind)) {
      groups.set(item.kind, {
        key: item.kind,
        label: meta.label,
        icon: meta.icon,
        items: [],
      });
    }
    groups.get(item.kind).items.push({
      id: item.id,
      title: item.title,
      description: item.description,
      sourceIds: [item.id],
      href: item.href ?? undefined,
    });
  }
  return [...groups.values()];
}

function sopStatusesForTask(sops, taskId) {
  const linked = sops.filter((sop) => (sop.relatedIds ?? []).includes(taskId));
  return {
    approved: linked.filter((sop) => sop.status === "approved"),
    draft: linked.filter((sop) => sop.status === "draft"),
    outdated: linked.filter((sop) => sop.status === "outdated"),
  };
}

function dueBucketDescription(key) {
  if (key === "overdue") return `Before ${formatDate(DEMO_TODAY, { weekday: true })}`;
  if (key === "today") return formatDate(DEMO_TODAY, { weekday: true, year: true });
  if (key === "this_week") {
    return `After today through ${formatDate(getDueWeekEnd(), { weekday: true })}`;
  }
  if (key === "later") return `After ${formatDate(getDueWeekEnd(), { weekday: true })}`;
  return "No due date set";
}

function TaskStatusSelect({ task, onChange, className }) {
  const id = `task-status-${task.task_id}`;
  return (
    <div className={cn("relative", className)}>
      <label htmlFor={id} className="sr-only">
        Status menu for {task.task_id}: {task.title}
      </label>
      <select
        id={id}
        value={task.status}
        onChange={(event) => onChange(task, event.target.value)}
        className="h-11 w-full appearance-none rounded-control border border-line bg-surface pl-2.5 pr-8 text-meta font-medium text-ink-muted transition-colors duration-150 hover:border-line-strong focus:border-accent lg:h-9"
      >
        {STATUS_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-subtle"
      />
    </div>
  );
}

function TaskCard({
  task,
  onOpen,
  onStatusChange,
  onDragStart,
  onDragEnd,
  dragging = false,
}) {
  const timing = timingBadge(task);
  const done = task.status === "done";
  return (
    <article
      draggable
      onDragStart={(event) => onDragStart(event, task)}
      onDragEnd={onDragEnd}
      data-task-id={task.task_id}
      data-task-status={task.status}
      className={cn(
        "rounded-control border border-line bg-surface p-3 shadow-card transition-[border-color,opacity] duration-150 hover:border-line-strong",
        dragging && "opacity-50",
      )}
    >
      <button
        type="button"
        onClick={() => onOpen(task)}
        aria-label={`Open task ${task.task_id}: ${task.title}`}
        className="block w-full cursor-pointer rounded-chip text-left"
      >
        <span className="flex items-center justify-between gap-2">
          <SourceChip id={task.task_id} interactive={false} />
          <PriorityBadge level={task.priority} />
        </span>
        <span
          className={cn(
            "mt-2 line-clamp-3 block text-secondary font-medium leading-5",
            done ? "text-ink-muted" : "text-ink",
          )}
        >
          {task.title}
        </span>
        {timing || task.demo || task.access === "ceo-only" ? (
          <span className="mt-2 flex flex-wrap items-center gap-1.5">
            {timing ? <StatusBadge label={timing.label} tone={timing.tone} /> : null}
            {task.demo ? <StatusBadge label="Created in demo" tone="neutral" /> : null}
            {task.access === "ceo-only" ? <CeoOnlyBadge /> : null}
          </span>
        ) : null}
        <span className="mt-2 flex items-start justify-between gap-2 text-meta text-ink-muted">
          <span className="min-w-0 truncate">{task.owner}</span>
          <span className="shrink-0 font-mono text-[11px] leading-4 text-ink-subtle">
            {task.dueDate ? `due ${formatDate(task.dueDate, { year: false })}` : "No date"}
          </span>
        </span>
      </button>
      <div className="mt-2.5 border-t border-line pt-2">
        <TaskStatusSelect task={task} onChange={onStatusChange} />
      </div>
    </article>
  );
}

function BoardColumn({
  column,
  tasks,
  active,
  onDragOver,
  onDragLeave,
  onDrop,
  cardProps,
}) {
  return (
    <section
      aria-label={`${column.label} column`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={cn(
        "flex min-h-[270px] flex-col rounded-control border bg-canvas/30 transition-colors duration-150",
        active ? "border-accent bg-accent-subtle/40" : "border-line",
      )}
    >
      <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[column.key])}
          />
          <h3 className="text-subheading text-ink">{column.label}</h3>
        </div>
        <span
          className="font-mono text-meta tabular-nums text-ink-subtle"
          aria-label={`${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
        >
          {tasks.length}
        </span>
      </header>
      <div
        data-board-column={column.key}
        className="flex flex-1 flex-col gap-2.5 p-2.5"
      >
        {tasks.length === 0 ? (
          <p className="rounded-control border border-dashed border-line px-3 py-4 text-center text-meta text-ink-subtle">
            {column.key === "done"
              ? "Drop a card here to complete."
              : "No tasks here."}
          </p>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task.task_id}
              task={task}
              {...cardProps}
              dragging={cardProps.draggingTaskId === task.task_id}
            />
          ))
        )}
      </div>
    </section>
  );
}

function RelatedLinks({ groups, onSelectTask }) {
  if (groups.length === 0) {
    return (
      <p className="text-secondary text-ink-muted">
        No related records linked to this task.
      </p>
    );
  }
  return (
    <div className="space-y-3.5">
      {groups.map((group) => {
        const Icon = group.icon ?? FileText;
        return (
          <div key={group.key}>
            <div className="flex items-center gap-2">
              <Icon size={16} aria-hidden="true" className="shrink-0 text-ink-subtle" />
              <h4 className="font-mono text-[11px] font-medium leading-4 text-ink-muted">
                {group.label}
              </h4>
              <span className="font-mono text-[11px] leading-4 text-ink-subtle tabular-nums">
                {group.items.length}
              </span>
            </div>
            <ul className="mt-1.5 divide-y divide-line border-y border-line">
              {group.items.map((item) => {
                const body = (
                  <span className="min-w-0 flex-1">
                    <SourceChip id={item.id} interactive={false} />
                    <span className="mt-1 block text-secondary font-medium text-ink">
                      {item.title}
                    </span>
                    <span className="mt-0.5 block text-meta text-ink-muted">
                      {item.description}
                    </span>
                  </span>
                );
                const chevron = (
                  <ChevronRight
                    size={16}
                    aria-hidden="true"
                    className="mt-1 shrink-0 text-ink-subtle"
                  />
                );
                const isTaskLink =
                  group.key === "task" && item.href?.startsWith("/tasks?task=");
                if (isTaskLink) {
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => onSelectTask(item.id)}
                        className="flex min-h-11 w-full items-start gap-2 px-1 py-2 text-left transition-colors duration-150 hover:bg-surface-muted/60"
                      >
                        {body}
                        {chevron}
                      </button>
                    </li>
                  );
                }
                if (!item.href) {
                  return (
                    <li key={item.id}>
                      <div className="flex items-start gap-2 px-1 py-2">{body}</div>
                    </li>
                  );
                }
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className="flex min-h-11 items-start gap-2 px-1 py-2 transition-colors duration-150 hover:bg-surface-muted/60"
                    >
                      {body}
                      {chevron}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function TaskDetailContent({
  task,
  tasks,
  sops,
  relatedGroups,
  onStatusChange,
  onSelectTask,
}) {
  const timing = timingBadge(task);
  const sopStatus = sopStatusesForTask(sops, task.task_id);
  const linkedSopCount =
    sopStatus.approved.length + sopStatus.draft.length + sopStatus.outdated.length;
  const pmRecord =
    task.task_id === "TK008" || (task.sourceIds ?? []).includes("PM-FL3-LUB-11")
      ? getSourceById("PM-FL3-LUB-11")
      : null;
  const dependencyTasks = (task.dependsOn ?? [])
    .map((id) => tasks.find((item) => item.task_id === id))
    .filter(Boolean);
  const blockers =
    task.blockers?.length > 0
      ? task.blockers
      : task.waitingOn?.length > 0
        ? task.waitingOn
        : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1.5">
        <PriorityBadge level={task.priority} />
        <StatusBadge
          label={TASK_STATUS_LABELS[task.status] ?? task.status}
          tone={statusTone(task.status)}
        />
        {timing ? <StatusBadge label={timing.label} tone={timing.tone} /> : null}
        {task.demo ? <StatusBadge label="Created in demo" tone="neutral" /> : null}
        {task.access === "ceo-only" ? <CeoOnlyBadge /> : null}
      </div>

      <p className="text-body text-ink">{task.summary}</p>

      {pmRecord ? (
        <WarningNote
          title={`FL-3 PM itself overdue since ${formatDate(pmRecord.due_date)}`}
          sourceIds={[pmRecord.pm_id]}
        >
          {pmRecord.task} ({pmRecord.pm_id}) at {pmRecord.plant} was due{" "}
          {formatDate(pmRecord.due_date)} and is {pmRecord.status} on snapshot{" "}
          {pmRecord.snapshot}. {pmRecord.remarks ? `${pmRecord.remarks}. ` : ""}
          This PM overdue date is separate from this slot task due date of{" "}
          {formatDate(task.dueDate)}.
        </WarningNote>
      ) : null}

      <div className="grid gap-x-6 gap-y-4 border-y border-line py-4 sm:grid-cols-2">
        <div>
          <p className="text-meta text-ink-subtle">Owner</p>
          <p className="mt-1 text-body text-ink">{task.owner}</p>
        </div>
        <div>
          <p className="text-meta text-ink-subtle">Task due date</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-body text-ink">
            {dueLabel(task)}
            {timing ? <StatusBadge label={timing.label} tone={timing.tone} /> : null}
          </p>
          {task.dueDateNote ? (
            <p className="mt-1 text-meta text-ink-muted">{task.dueDateNote}</p>
          ) : null}
        </div>
        <div>
          <p className="text-meta text-ink-subtle">Status</p>
          <p className="mt-1 text-body text-ink">
            {TASK_STATUS_LABELS[task.status] ?? task.status}
          </p>
        </div>
        <div>
          <p className="text-meta text-ink-subtle">Priority</p>
          <p className="mt-1 text-body text-ink">
            {PRIORITY_LABELS[task.priority] ?? task.priority}
          </p>
        </div>
      </div>

      <DetailSection title="Status control">
        <div className="max-w-xs">
          <SelectField
            label="Task status"
            value={task.status}
            onChange={(event) => onStatusChange(task, event.target.value)}
            options={STATUS_OPTIONS}
          />
        </div>
        <p className="text-meta text-ink-muted">
          Status changes only by you. Choosing Done asks for confirmation first.
          Nothing is sent and no task is auto-completed.
        </p>
        {task.task_id === "TK002" ? (
          <p className="text-meta text-ink-muted">
            Marking MPCB task TK002 Done clears the MPCB pending decision;
            reopening brings it back.
          </p>
        ) : null}
        {task.task_id === "TK005" ? (
          <p className="text-meta text-ink-muted">
            Marking steel task TK005 Done clears the steel pending decision;
            reopening brings it back.
          </p>
        ) : null}
        {task.task_id === "TK008" ? (
          <p className="text-meta text-ink-muted">
            Overdue task: due 27 Nov 2026 derived from E029 (sent 22 Nov 2026)
            asking for 6 hours &quot;this week&quot;, separate from the PM overdue
            date of 14 Nov 2026.
          </p>
        ) : null}
        {task.status === "done" ? (
          <p className="text-meta text-ink-muted">
            {task.proofSourceId
              ? `Done with proof source ${task.proofSourceId}${task.completedAt ? ` · completed ${formatDate(task.completedAt, { year: true, time: true })}` : ""}.`
              : "Marked Done manually in this demo; no proof source stored."}
          </p>
        ) : null}
      </DetailSection>

      <div className="grid gap-5 md:grid-cols-2">
        <DetailSection title="Blockers">
          {blockers.length === 0 ? (
            <p className="text-secondary text-ink-muted">No blockers recorded.</p>
          ) : (
            <ul className="list-disc space-y-1.5 pl-4 text-secondary text-ink">
              {blockers.map((blocker, index) => (
                <li key={index}>{blocker}</li>
              ))}
            </ul>
          )}
        </DetailSection>

        <DetailSection title="Dependencies">
          {dependencyTasks.length === 0 ? (
            <p className="text-secondary text-ink-muted">
              No task dependencies recorded.
            </p>
          ) : (
            <ul className="space-y-2">
              {dependencyTasks.map((dep) => (
                <li key={dep.task_id}>
                  <button
                    type="button"
                    onClick={() => onSelectTask(dep.task_id)}
                    className="block w-full rounded-control border border-line bg-canvas/25 p-3 text-left transition-colors duration-150 hover:border-line-strong"
                  >
                    <span className="flex flex-wrap items-center gap-1.5">
                      <SourceChip id={dep.task_id} interactive={false} />
                      <StatusBadge
                        label={TASK_STATUS_LABELS[dep.status] ?? dep.status}
                        tone={statusTone(dep.status)}
                      />
                    </span>
                    <span className="mt-1 block text-secondary font-medium text-ink">
                      {dep.title}
                    </span>
                    <span className="mt-0.5 block text-meta text-ink-muted">
                      {dep.owner} · due {dueLabel(dep)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DetailSection>
      </div>

      <DetailSection title="Next step">
        <p className="text-body text-ink">{task.nextStep}</p>
      </DetailSection>

      <DetailSection title="Sources">
        <div className="flex flex-wrap items-center gap-1.5">
          {(task.sourceIds ?? []).map((sourceId) => (
            <SourceChip key={sourceId} id={sourceId} />
          ))}
          {(task.relatedIds ?? [])
            .filter((id) => !(task.sourceIds ?? []).includes(id))
            .slice(0, 8)
            .map((id) => (
              <SourceChip key={id} id={id} interactive={false} />
            ))}
        </div>
        {task.createdFrom ? (
          <p className="text-meta text-ink-muted">
            Created from {task.createdFrom.type}{" "}
            <Link
              className="font-medium text-accent-strong hover:underline"
              href={`/mail?thread=${task.createdFrom.threadId ?? ""}&email=${task.createdFrom.id}`}
            >
              {task.createdFrom.id}
            </Link>
            .
          </p>
        ) : null}
      </DetailSection>

      <DetailSection title="Related SOP">
        {linkedSopCount === 0 || sopStatus.approved.length === 0 ? (
          <WarningNote title="No approved SOP">
            No approved SOP covers this task. Draft or outdated versions are not
            guidance.
          </WarningNote>
        ) : null}
        {sopStatus.approved.map((sop) => (
          <div
            key={sop.id}
            className="flex flex-wrap items-center gap-2 border-l-2 border-low-line py-0.5 pl-3"
          >
            <StatusBadge label="Approved SOP" tone="low" />
            <span className="text-body text-ink">{sop.title}</span>
            <span className="text-meta text-ink-muted">
              v{sop.version} · effective {formatDate(sop.effectiveDate)}
            </span>
          </div>
        ))}
        {sopStatus.draft.map((sop) => (
          <WarningNote key={sop.id} title="Draft SOP - not company guidance">
            {sop.title} (version {sop.version})
          </WarningNote>
        ))}
        {sopStatus.outdated.map((sop) => (
          <WarningNote key={sop.id} title="Outdated SOP - do not use">
            {sop.title} (version {sop.version}) - retained for history only;
            never guidance.
          </WarningNote>
        ))}
      </DetailSection>

      <DetailSection title="Related links">
        <RelatedLinks groups={relatedGroups} onSelectTask={onSelectTask} />
      </DetailSection>
    </div>
  );
}

export function TasksScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { tasks, mailBadgeCount, tasksBadgeCount, setTaskStatus } = useWorkspace();

  const [loading, setLoading] = useState(true);
  const [confirmDoneTaskId, setConfirmDoneTaskId] = useState(null);
  const [draggingTaskId, setDraggingTaskId] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 250);
    return () => window.clearTimeout(timer);
  }, []);

  const sops = getSops();

  const viewParam = searchParams.get("view") === "due" ? "due" : "board";
  const priorityRaw = searchParams.get("priority") ?? "all";
  const priorityParam = FILTER_PRIORITY_OPTIONS.some(
    (option) => option.value === priorityRaw && option.value !== "all",
  )
    ? priorityRaw
    : "all";
  const taskParam = searchParams.get("task") ?? "";
  const selectedTask = taskParam
    ? tasks.find((task) => task.task_id === taskParam) ?? null
    : null;

  const ownerKeys = new Set(tasks.map((task) => task.ownerKey));
  const ownerRaw = searchParams.get("owner") ?? "";
  const ownerKeyValid = ownerKeys.has(ownerRaw) ? ownerRaw : null;
  const ownerParam =
    ownerKeyValid && ownerKeyValid !== "vikram" ? ownerKeyValid : null;
  const explicitTab = searchParams.get("tab");
  const explicitTabParam =
    explicitTab === "team" || explicitTab === "mine" ? explicitTab : null;
  const inferredTab =
    ownerKeyValid === "vikram"
      ? "mine"
      : ownerKeyValid
        ? "team"
        : explicitTabParam ??
          (selectedTask
            ? selectedTask.ownerKey === "vikram"
              ? "mine"
              : "team"
            : "mine");
  const tabParam = ownerParam ? "team" : inferredTab;

  function setParams(updates) {
    const next = new URLSearchParams(searchParams.toString());
    next.delete("status");
    next.delete("sort");
    for (const [key, value] of Object.entries(updates)) {
      if (
        value === null ||
        value === undefined ||
        value === "" ||
        (key === "view" && value === "board") ||
        (key === "tab" && value === "mine") ||
        (key === "priority" && value === "all")
      ) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    }
    const query = next.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }

  function selectTask(task) {
    setParams({ task: task.task_id });
  }

  function selectTaskById(taskId) {
    setParams({ task: taskId });
  }

  function clearTaskSelection() {
    const updates = { task: null };
    if (!explicitTabParam && !ownerParam && selectedTask) {
      updates.tab = selectedTask.ownerKey === "vikram" ? null : "team";
    }
    setParams(updates);
  }

  function clearFilters() {
    setParams({
      tab: null,
      priority: null,
      owner: null,
      task: null,
    });
  }

  async function handleStatusChange(task, nextStatus) {
    if (!task || nextStatus === task.status) return;
    if (nextStatus === "done") {
      setConfirmDoneTaskId(task.task_id);
      return;
    }
    const ok = await setTaskStatus(task.task_id, nextStatus);
    if (!ok) return;
    toast({
      tone: "info",
      title: `${task.task_id} marked ${TASK_STATUS_LABELS[nextStatus]}`,
      description: "Saved to the demo database. Nothing was sent.",
    });
  }

  async function confirmDone() {
    const task = tasks.find((item) => item.task_id === confirmDoneTaskId);
    if (task) {
      const ok = await setTaskStatus(task.task_id, "done");
      if (!ok) {
        setConfirmDoneTaskId(null);
        return;
      }
      toast({
        tone: "success",
        title: `${task.task_id} marked Done`,
        description: "Saved in the demo database. Nothing was sent.",
      });
    }
    setConfirmDoneTaskId(null);
  }

  function handleDragStart(event, task) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", task.task_id);
    setDraggingTaskId(task.task_id);
  }

  function handleDragEnd() {
    setDraggingTaskId(null);
    setDragOverStatus(null);
  }

  function handleDropOnColumn(event, nextStatus) {
    event.preventDefault();
    const taskId =
      event.dataTransfer?.getData("text/plain") || draggingTaskId || "";
    setDragOverStatus(null);
    setDraggingTaskId(null);
    if (!taskId) return;
    const task = tasks.find((item) => item.task_id === taskId);
    if (task) handleStatusChange(task, nextStatus);
  }

  function handleOwnerClick(ownerKey) {
    if (ownerKey === "vikram") {
      setParams({ tab: null, owner: null });
      return;
    }
    if (tabParam === "team" && ownerParam === ownerKey) {
      setParams({ owner: null });
      return;
    }
    setParams({ tab: "team", owner: ownerKey });
  }

  if (loading) {
    return (
      <AppShell badges={{ mail: mailBadgeCount, tasks: tasksBadgeCount }}>
        <div className="space-y-6">
          <PageHeader
            eyebrow="CEO desk · Tasks"
            title="Tasks & Commitments"
            description="Board, workload and deadlines across the CEO desk."
          />
          <LoadingState variant="list" rows={6} label="Loading tasks" />
        </div>
      </AppShell>
    );
  }

  const tabCounts = getTabCounts(tasks);
  const ownerForFilter = ownerParam;
  const filteredTasks = filterTasks(tasks, {
    tab: tabParam,
    priority: priorityParam,
    owner: ownerForFilter,
  });
  const boardColumns = buildBoard(filteredTasks);
  const dueBuckets = buildDueBuckets(filteredTasks);
  const workload = buildOwnerWorkload(
    tasks,
    (task) => priorityParam === "all" || task.priority === priorityParam,
  );
  const maxOpen = workload.reduce(
    (max, row) => Math.max(max, row.openCount),
    0,
  );
  const openTaskCount = workload.reduce((sum, row) => sum + row.openCount, 0);
  const selectedOwnerRow = ownerParam
    ? workload.find((row) => row.ownerKey === ownerParam)
    : null;
  const activeOwnerKey =
    ownerParam ?? (tabParam === "mine" ? "vikram" : null);
  const hasActiveFilters =
    tabParam !== "mine" || priorityParam !== "all" || Boolean(ownerParam);

  const linkedItems = selectedTask ? buildRelatedItems(selectedTask, tasks) : [];
  const relatedGroups = buildRelatedGroups(linkedItems);

  const confirmTask = confirmDoneTaskId
    ? tasks.find((task) => task.task_id === confirmDoneTaskId) ?? null
    : null;

  const cardProps = {
    onOpen: selectTask,
    onStatusChange: handleStatusChange,
    onDragStart: handleDragStart,
    onDragEnd: handleDragEnd,
    draggingTaskId,
  };

  return (
    <AppShell badges={{ mail: mailBadgeCount, tasks: tasksBadgeCount }}>
      <div className="space-y-5 md:space-y-6">
        <PageHeader
          eyebrow="CEO desk · Tasks"
          title="Tasks & Commitments"
          description="Board, workload and deadlines across the CEO desk. Overdue and Today use the fixed demo date of Mon 30 Nov 2026 IST."
        />

        <section
          aria-label="Task controls"
          className="rounded-card border border-line bg-surface p-4"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-wrap items-end gap-x-5 gap-y-4">
              <div>
                <p className="mb-1.5 text-meta font-medium text-ink-muted">
                  View
                </p>
                <SegmentedControl
                  ariaLabel="Task view"
                  options={[
                    { value: "board", label: "Board" },
                    { value: "due", label: "Due date" },
                  ]}
                  value={viewParam}
                  onChange={(value) =>
                    setParams({ view: value === "board" ? null : value })
                  }
                />
              </div>
              <div>
                <p className="mb-1.5 text-meta font-medium text-ink-muted">
                  Ownership
                </p>
                <SegmentedControl
                  ariaLabel="Task ownership"
                  options={[
                    { value: "mine", label: "My tasks", count: tabCounts.mine },
                    {
                      value: "team",
                      label: "Team commitments",
                      count: tabCounts.team,
                    },
                  ]}
                  value={tabParam}
                  onChange={(value) =>
                    setParams({
                      tab: value === "mine" ? null : value,
                      owner: null,
                    })
                  }
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <SelectField
                label="Priority"
                value={priorityParam}
                onChange={(event) =>
                  setParams({ priority: event.target.value })
                }
                options={FILTER_PRIORITY_OPTIONS}
                className="w-full min-w-[170px] sm:w-48"
              />
              {selectedOwnerRow ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setParams({ owner: null })}
                  className="max-w-full"
                >
                  Owner: {selectedOwnerRow.owner} · Clear
                </Button>
              ) : null}
            </div>
          </div>

          {hasActiveFilters ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <p className="text-meta text-ink-muted">
                Showing {filteredTasks.length} of {tasks.length} tasks for{" "}
                {tabParam === "mine" ? "My tasks" : "Team commitments"}
                {priorityParam !== "all"
                  ? ` · ${PRIORITY_LABELS[priorityParam]} priority`
                  : ""}
                {selectedOwnerRow ? ` · ${selectedOwnerRow.owner}` : ""}.
              </p>
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            </div>
          ) : null}
        </section>

        <SectionCard
          title="Workload by owner"
          description={`Open tasks only${priorityParam === "all" ? "" : ` · ${PRIORITY_LABELS[priorityParam]} priority`} · ${openTaskCount} open across ${workload.length} owners. Click an owner to filter.`}
        >
          <div
            className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2"
            aria-label="Workload by owner chart"
          >
            {workload.map((row) => {
              const selected = activeOwnerKey === row.ownerKey;
              const width = maxOpen > 0 ? (row.openCount / maxOpen) * 100 : 0;
              return (
                <button
                  key={row.ownerKey}
                  type="button"
                  data-owner-key={row.ownerKey}
                  aria-pressed={selected}
                  aria-label={`Filter by ${row.owner}, ${row.openCount} open ${row.openCount === 1 ? "task" : "tasks"}`}
                  onClick={() => handleOwnerClick(row.ownerKey)}
                  className={cn(
                    "group flex min-h-11 items-center gap-3 rounded-control px-2 py-1.5 text-left transition-colors duration-150 hover:bg-surface-muted/70",
                    selected && "bg-accent-subtle/60",
                  )}
                >
                  <span className="w-28 shrink-0 truncate text-meta font-medium text-ink sm:w-36">
                    {row.owner}
                  </span>
                  <span
                    aria-hidden="true"
                    className="relative h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-muted"
                  >
                    <span
                      className={cn(
                        "absolute inset-y-0 left-0 rounded-full transition-colors duration-150",
                        selected
                          ? "bg-accent"
                          : "bg-ink-subtle/75 group-hover:bg-ink-subtle",
                      )}
                      style={{ width: `${width}%` }}
                    />
                  </span>
                  <span className="w-6 shrink-0 text-right font-mono text-meta tabular-nums text-ink">
                    {row.openCount}
                  </span>
                </button>
              );
            })}
          </div>
        </SectionCard>

        {filteredTasks.length === 0 ? (
          <SectionCard
            title={viewParam === "board" ? "Task board" : "Due dates"}
            count={0}
            description="No tasks match the current filters."
          >
            <EmptyState
              compact
              icon={ClipboardList}
              title="No tasks match these filters"
              description="Try another tab, priority, or owner filter."
              action={
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          </SectionCard>
        ) : viewParam === "board" ? (
          <SectionCard
            title="Task board"
            count={filteredTasks.length}
            description="Drag cards between columns, or use the status menu on a card for keyboard and touch. Dropping on Done asks for confirmation."
            padded={false}
          >
            <div
              className="overflow-x-auto overscroll-x-contain p-3 md:p-4"
              data-task-board-scroll
              tabIndex={0}
              aria-label="Task board, scroll horizontally to see all columns"
            >
              <div className="grid min-w-[1060px] grid-cols-4 gap-3 xl:min-w-0">
                {boardColumns.map((column) => (
                  <BoardColumn
                    key={column.key}
                    column={column}
                    tasks={column.tasks}
                    active={dragOverStatus === column.key}
                    onDragOver={(event) => {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                      if (dragOverStatus !== column.key) {
                        setDragOverStatus(column.key);
                      }
                    }}
                    onDragLeave={(event) => {
                      if (event.currentTarget.contains(event.relatedTarget)) return;
                      setDragOverStatus((current) =>
                        current === column.key ? null : current,
                      );
                    }}
                    onDrop={(event) => handleDropOnColumn(event, column.key)}
                    cardProps={cardProps}
                  />
                ))}
              </div>
            </div>
          </SectionCard>
        ) : (
          <div className="space-y-4" aria-label="Tasks by due date">
            {dueBuckets.map((bucket) => (
              <div key={bucket.key} data-due-bucket={bucket.key}>
                <SectionCard
                  title={bucket.label}
                  count={bucket.tasks.length}
                  description={dueBucketDescription(bucket.key)}
                  headingLevel="h3"
                >
                  {bucket.tasks.length === 0 ? (
                    <p className="text-secondary text-ink-muted">
                      No tasks in this bucket.
                    </p>
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {bucket.tasks.map((task) => (
                        <TaskCard
                          key={task.task_id}
                          task={task}
                          {...cardProps}
                          dragging={draggingTaskId === task.task_id}
                        />
                      ))}
                    </div>
                  )}
                </SectionCard>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(taskParam)}
        onClose={clearTaskSelection}
        variant="drawer-tasks"
        title={selectedTask ? selectedTask.title : taskParam ? "Task not found" : ""}
        description={
          selectedTask
            ? `Task ${selectedTask.task_id} · ${selectedTask.owner}`
            : taskParam
              ? `No curated task matches "${taskParam}".`
              : undefined
        }
        bodyClassName="p-4 md:p-5"
      >
        {!taskParam ? null : selectedTask ? (
          <TaskDetailContent
            task={selectedTask}
            tasks={tasks}
            sops={sops}
            relatedGroups={relatedGroups}
            onStatusChange={handleStatusChange}
            onSelectTask={selectTaskById}
          />
        ) : (
          <ErrorState
            title="Task not found"
            description={`No curated task matches "${taskParam}".`}
            onRetry={clearTaskSelection}
            retryLabel="Close and return to tasks"
          />
        )}
      </Dialog>

      <Dialog
        open={Boolean(confirmDoneTaskId)}
        onClose={() => setConfirmDoneTaskId(null)}
        title="Mark task Done?"
        description={
          confirmTask ? `${confirmTask.task_id} · ${confirmTask.title}` : undefined
        }
        bodyClassName="p-4 md:p-5"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDoneTaskId(null)}>
              Cancel
            </Button>
            <Button icon={CircleCheck} onClick={confirmDone}>
              Mark Done
            </Button>
          </>
        }
      >
        <p className="text-body text-ink">
          This saves the status as Done in the demo database. Nothing is sent,
          and no task is auto-completed.
        </p>
        {confirmDoneTaskId === "TK002" || confirmDoneTaskId === "TK005" ? (
          <p className="mt-2 text-secondary text-ink-muted">
            Marking this task Done also clears the linked{" "}
            {confirmDoneTaskId === "TK002" ? "MPCB" : "steel"} pending decision
            in this demo. Reopening the task brings it back.
          </p>
        ) : null}
      </Dialog>
    </AppShell>
  );
}
