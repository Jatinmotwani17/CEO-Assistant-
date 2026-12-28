"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CircleCheck,
  ClipboardList,
  Factory,
  Mail,
  MessageCircle,
  MessageSquare,
  Plus,
  Radar,
  Video,
} from "lucide-react";
import { AiBlock } from "@/components/ui/AiBlock";
import { AppShell } from "@/components/ui/AppShell";
import { Button } from "@/components/ui/Button";
import { CeoOnlyBadge } from "@/components/ui/CeoOnlyBadge";
import { CitedText } from "@/components/ui/CitedText";
import { DataList, DataListRow } from "@/components/ui/DataList";
import { DetailPanel, DetailSection } from "@/components/ui/DetailPanel";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PriorityBadge } from "@/components/ui/PriorityBadge";
import { RelatedPanel } from "@/components/ui/RelatedPanel";
import { SectionCard } from "@/components/ui/SectionCard";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SelectField } from "@/components/ui/SelectField";
import { SourceChip } from "@/components/ui/SourceChip";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { WarningNote } from "@/components/ui/WarningNote";
import { useToast } from "@/components/ui/Toast";
import { useWorkspace } from "@/features/workspace/WorkspaceProvider";
import {
  getContacts,
  getEmails,
  getSops,
  getSourceById,
} from "@/services";
import { DEMO_TODAY, PRIORITY_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { inferSourceType } from "@/lib/sources";
import { MEETING_EVENT } from "@/lib/sourceTargets";
import { cn } from "@/lib/cn";

const SOURCE_ID_PATTERN = /^(E\d+|C\d{3}|M\d+|S\d+|WA:|TK\d+|PM-|KT-)/;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "priority", label: "Priority" },
  { value: "subject", label: "Subject A-Z" },
];

const PRIORITY_OPTIONS = [
  { value: "high", label: PRIORITY_LABELS.high },
  { value: "medium", label: PRIORITY_LABELS.medium },
  { value: "low", label: PRIORITY_LABELS.low },
];

const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };

function relatedSourceIds(ids = []) {
  return ids.filter((id) => SOURCE_ID_PATTERN.test(String(id)));
}

function displayName(person) {
  return person?.name ?? "Unknown";
}

function recipientLine(people = []) {
  return people.map((person) => person?.name).filter(Boolean).join(", ") || "None";
}

function buildRelatedGroups(thread, tasks) {
  if (!thread) return [];
  const groups = new Map();
  const add = (key, label, icon, item) => {
    if (!groups.has(key)) groups.set(key, { key, label, icon, items: [] });
    groups.get(key).items.push(item);
  };
  const seen = new Set([thread.id, thread.threadId]);
  const ids = [...new Set(thread.relatedIds ?? [])];
  for (const id of ids) {
    if (seen.has(String(id))) continue;
    seen.add(String(id));
    const task = tasks.find((item) => item.task_id === id);
    if (task) {
      add("tasks", "Tasks", ClipboardList, {
        id: task.task_id,
        title: task.title,
        description: `${task.owner} · due ${task.dueDate ? formatDate(task.dueDate) : "No date set"}`,
        sourceIds: [task.task_id],
        href: `/tasks?task=${task.task_id}`,
      });
      continue;
    }
    const record = getSourceById(id);
    if (!record) continue;
    const type = inferSourceType(id);
    if (type === "email") {
      add("mail", "Mail", Mail, {
        id,
        title: record.subject,
        description: `From ${displayName(record.from)} · ${formatDate(record.datetime, { weekday: true, year: true })}`,
        sourceIds: [id],
        href: `/mail?thread=${record.thread_id}&email=${record.email_id}`,
      });
    } else if (type === "calendar") {
      add("calendar", "Calendar", CalendarDays, {
        id,
        title: record.title,
        description: formatDate(record.start, { weekday: true, year: true }),
        sourceIds: [id],
        href: `/calendar?event=${record.event_id}`,
      });
    } else if (type === "task") {
      add("tasks", "Tasks", ClipboardList, {
        id,
        title: record.title,
        description: record.owner,
        sourceIds: [id],
        href: `/tasks?task=${id}`,
      });
    } else if (type === "chat") {
      add("chats", "Chats", MessageCircle, {
        id,
        title: record.chat_name,
        description: "Business WhatsApp thread",
        sourceIds: [id],
        href: "/mail",
      });
    } else if (type === "meeting") {
      add("meetings", "Meetings", Video, {
        id,
        title: record.title ?? `Meeting ${id}`,
        description: "Transcript recording",
        sourceIds: [id],
        href: MEETING_EVENT[id] ? `/calendar?event=${MEETING_EVENT[id]}` : "/calendar",
      });
    } else if (type === "sms") {
      add("sms", "SMS", MessageSquare, {
        id,
        title: String(record.text ?? id).slice(0, 70),
        description: "Business SMS",
        sourceIds: [id],
        href: "/mail",
      });
    } else if (type === "competitor") {
      add("competitors", "Competitors", Radar, {
        id,
        title: record.headline ?? record.name ?? record.title ?? id,
        description: "Sample competitor record",
        sourceIds: [id],
        href: "/competitors",
      });
    } else {
      add("plant", "Plant", Factory, {
        id,
        title: record.title ?? record.task ?? record.label ?? id,
        description: "Plant record",
        sourceIds: [id],
      });
    }
  }
  return [...groups.values()];
}

function lsopStatus(sops, threadId) {
  const linked = sops.filter((sop) => (sop.relatedIds ?? []).includes(threadId));
  return {
    approved: linked.filter((sop) => sop.status === "approved"),
    draft: linked.filter((sop) => sop.status === "draft"),
    outdated: linked.filter((sop) => sop.status === "outdated"),
  };
}

export function MailScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const {
    threads,
    tasks,
    mailBadgeCount,
    tasksBadgeCount,
    editReply,
    approveReply,
  } = useWorkspace();

  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 250);
    return () => window.clearTimeout(timer);
  }, []);

  const allEmails = getEmails();
  const sops = getSops();

  const emailsByThread = useMemo(() => {
    const map = new Map();
    for (const email of allEmails) {
      if (!map.has(email.thread_id)) map.set(email.thread_id, []);
      map.get(email.thread_id).push(email);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          String(a.datetime).localeCompare(String(b.datetime)) ||
          a.email_id.localeCompare(b.email_id),
      );
    }
    return map;
  }, [allEmails]);

  const threadCards = useMemo(() => {
    return threads.map((thread) => {
      const emails = emailsByThread.get(thread.threadId) ?? [];
      const labels = Array.from(new Set(emails.flatMap((email) => email.labels ?? [])));
      const latest = emails[emails.length - 1] ?? null;
      return {
        ...thread,
        emails,
        labels,
        latest,
        latestAt: latest?.datetime ?? "",
        hasInbox: emails.some((email) => email.mailbox === "inbox"),
        hasSent: emails.some((email) => email.mailbox === "sent"),
      };
    });
  }, [threads, emailsByThread]);

  const threadParam = searchParams.get("thread") ?? "";
  const emailParam = searchParams.get("email") ?? "";
  const view = searchParams.get("view") === "inbox" || searchParams.get("view") === "sent"
    ? searchParams.get("view")
    : "all";
  const priorityParam = searchParams.get("priority") ?? "all";
  const labelParam = searchParams.get("label") ?? "all";
  const sortParam = SORT_OPTIONS.some((option) => option.value === searchParams.get("sort"))
    ? searchParams.get("sort")
    : "newest";

  function setParams(updates) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (
        value === null ||
        value === undefined ||
        value === "" ||
        value === "all" ||
        (key === "sort" && value === "newest")
      ) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    }
    const query = next.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }

  const selectedThread = threadParam
    ? threadCards.find(
        (thread) => thread.threadId === threadParam || thread.id === threadParam,
      ) ?? null
    : null;
  const detailActive = Boolean(threadParam);
  const selectedEmails = selectedThread?.emails ?? [];
  const selectedEmailId = selectedEmails.some((email) => email.email_id === emailParam)
    ? emailParam
    : null;

  useEffect(() => {
    if (!selectedEmailId) return;
    const element = document.getElementById(`email-${selectedEmailId}`);
    if (element) element.scrollIntoView({ block: "nearest" });
  }, [selectedEmailId, selectedThread?.id]);

  const priorities = ["high", "medium", "low"].filter((priority) =>
    threadCards.some((thread) => thread.priority === priority),
  );
  const priorityOptions = [
    { value: "all", label: "All priorities" },
    ...priorities.map((priority) => ({
      value: priority,
      label: PRIORITY_LABELS[priority] ?? priority,
    })),
  ];
  const allLabels = Array.from(
    new Set(threadCards.flatMap((thread) => thread.labels)),
  ).sort((a, b) => a.localeCompare(b));
  const labelOptions = [
    { value: "all", label: "All labels" },
    ...allLabels.map((label) => ({ value: label, label })),
  ];

  const filteredThreads = useMemo(() => {
    let list = threadCards.slice();
    if (view === "inbox") list = list.filter((thread) => thread.hasInbox);
    if (view === "sent") list = list.filter((thread) => thread.hasSent);
    if (priorityParam !== "all") {
      list = list.filter((thread) => thread.priority === priorityParam);
    }
    if (labelParam !== "all") {
      list = list.filter((thread) => thread.labels.includes(labelParam));
    }
    list.sort((a, b) => {
      if (sortParam === "oldest") {
        return String(a.latestAt).localeCompare(String(b.latestAt));
      }
      if (sortParam === "priority") {
        return (
          (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9) ||
          String(b.latestAt).localeCompare(String(a.latestAt))
        );
      }
      if (sortParam === "subject") {
        return a.subject.localeCompare(b.subject);
      }
      return (
        String(b.latestAt).localeCompare(String(a.latestAt)) ||
        a.threadId.localeCompare(b.threadId)
      );
    });
    return list;
  }, [threadCards, view, priorityParam, labelParam, sortParam]);

  const viewOptions = [
    { value: "all", label: "All", count: threadCards.length },
    {
      value: "inbox",
      label: "Inbox",
      count: threadCards.filter((thread) => thread.hasInbox).length,
    },
    {
      value: "sent",
      label: "Sent",
      count: threadCards.filter((thread) => thread.hasSent).length,
    },
  ];

  const relatedGroups = buildRelatedGroups(selectedThread, tasks);
  const relatedCount = relatedGroups.reduce(
    (sum, group) => sum + group.items.length,
    0,
  );

  const [taskDialogEmail, setTaskDialogEmail] = useState(null);
  const [confirmTaskEmail, setConfirmTaskEmail] = useState(null);

  const threadEmailIds = new Set(selectedEmails.map((email) => email.email_id));
  const linkedOpenTasks = selectedThread
    ? tasks
        .filter((task) => {
          if (task.status === "done") return false;
          const related = task.relatedIds ?? [];
          const sources = task.sourceIds ?? [];
          return (
            (selectedThread.relatedIds ?? []).includes(task.task_id) ||
            related.includes(selectedThread.threadId) ||
            related.includes(selectedThread.id) ||
            related.some((id) => threadEmailIds.has(id)) ||
            sources.some((id) => threadEmailIds.has(id))
          );
        })
        .sort((a, b) => a.task_id.localeCompare(b.task_id))
    : [];
  const primaryOpenTask = linkedOpenTasks[0] ?? null;

  const replyState = selectedThread
    ? selectedThread.replyState ?? { status: "draft", text: "" }
    : null;
  const replyApproved = replyState?.status === "approved-demo";
  const decisionCleared = Boolean(selectedThread?.decisionCleared);
  const decisionClearedBy = selectedThread?.decisionClearedBy ?? null;

  function selectThread(thread) {
    setParams({ thread: thread.threadId, email: null });
  }

  function clearThreadSelection() {
    setParams({ thread: null, email: null });
  }

  function clearFilters() {
    setParams({
      view: null,
      priority: null,
      label: null,
      sort: null,
      thread: null,
      email: null,
    });
  }

  async function handleApproveReply() {
    if (!selectedThread) return;
    const ok = await approveReply(selectedThread.id);
    if (!ok) return;
    toast({
      tone: "success",
      title: "Approved in demo",
      description: "Demo only, nothing sent. Saved to the demo database.",
    });
  }

  const threadSourceIds = selectedThread
    ? relatedSourceIds(selectedThread.relatedIds).slice(0, 4)
    : [];

  if (loading) {
    return (
      <AppShell
        badges={{ mail: mailBadgeCount, tasks: tasksBadgeCount }}
        related={({ onClose }) => (
          <RelatedPanel
            groups={[]}
            contextLabel="Mail"
            onClose={onClose}
            emptyTitle="Nothing linked yet"
            emptyDescription="Select a thread to see connected sources."
          />
        )}
        relatedCount={0}
      >
        <div className="space-y-6">
          <PageHeader
            eyebrow="CEO desk · Mail"
            title="Mail"
            description="Priority threads, evidence and decision-ready replies for the CEO desk."
          />
          <LoadingState variant="list" rows={6} label="Loading mail" />
        </div>
      </AppShell>
    );
  }

  const threadList = (
    <SectionCard
      title="Threads"
      count={filteredThreads.length}
      description={`Showing ${filteredThreads.length} of ${threadCards.length} curated business threads.`}
      padded={false}
    >
      <DataList
        items={filteredThreads}
        ariaLabel="Mail threads"
        getKey={(thread) => thread.id}
        empty={
          <div className="p-4">
            <EmptyState
              compact
              icon={Mail}
              title="No threads match these filters"
              description="Try another view, priority or label, or clear the filters."
              action={
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          </div>
        }
        renderItem={(thread) => {
          const selected = selectedThread?.id === thread.id;
          const cleared = Boolean(thread.decisionCleared);
          const clearedLabel =
            thread.decisionClearedBy === "reply"
              ? "Approved in demo"
              : "Task Done";
          return (
            <DataListRow
              onClick={() => selectThread(thread)}
              selected={selected}
              title={thread.subject}
              description={`Latest from ${displayName(thread.latest?.from)} · ${thread.emails.length} email${thread.emails.length === 1 ? "" : "s"}`}
              meta={
                <>
                  {thread.latest ? (
                    <SourceChip id={thread.latest.email_id} interactive={false} />
                  ) : null}
                  {thread.labels.slice(0, 2).map((label) => (
                    <span
                      key={label}
                      className="rounded-chip border border-line px-1.5 py-0.5 font-mono text-[10px] leading-4 text-ink-muted"
                    >
                      {label}
                    </span>
                  ))}
                  <span>{formatDate(thread.latestAt, { year: true })}</span>
                </>
              }
              trailing={
                <span className="flex flex-col items-end gap-1.5">
                  <PriorityBadge level={thread.priority} />
                  {thread.needsCeoDecision ? (
                    cleared ? (
                      <StatusBadge
                        label={clearedLabel}
                        tone={thread.decisionClearedBy === "reply" ? "accent" : "low"}
                      />
                    ) : (
                      <StatusBadge label="Decision pending" tone="high" />
                    )
                  ) : null}
                </span>
              }
            />
          );
        }}
      />
    </SectionCard>
  );

  let detailBody;
  if (!threadParam) {
    detailBody = (
      <SectionCard title="Thread detail" description="Choose a thread to read its evidence and edit the suggested reply.">
        <EmptyState
          compact
          icon={Mail}
          title="Select a thread"
          description="Threads open here with emails, sample AI summary, business impact, related SOP and reply controls."
        />
      </SectionCard>
    );
  } else if (!selectedThread) {
    detailBody = (
      <ErrorState
        title="Thread not found"
        description={`No curated mail thread matches "${threadParam}".`}
        onRetry={clearThreadSelection}
        retryLabel="Back to threads"
      />
    );
  } else {
    const sopStatus = lsopStatus(sops, selectedThread.id);
    const linkedSopCount =
      sopStatus.approved.length + sopStatus.draft.length + sopStatus.outdated.length;

    detailBody = (
      <div className="space-y-5">
        <DetailPanel
          eyebrow={`Thread · ${selectedThread.threadId}`}
          title={selectedThread.subject}
          badges={
            <>
              <PriorityBadge level={selectedThread.priority} />
              {selectedThread.needsCeoDecision ? (
                decisionCleared ? (
                  <StatusBadge
                    label={decisionClearedBy === "reply" ? "Approved in demo" : "Task Done"}
                    tone={decisionClearedBy === "reply" ? "accent" : "low"}
                  />
                ) : (
                  <StatusBadge label="Pending CEO decision" tone="high" />
                )
              ) : null}
              {replyApproved && !decisionCleared ? (
                <StatusBadge label="Approved in demo" tone="accent" />
              ) : null}
              {selectedThread.access === "ceo-only" ? <CeoOnlyBadge /> : null}
              {selectedThread.labels?.map((label) => (
                <span
                  key={label}
                  className="docket-tag rounded-chip border border-line bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] leading-4 text-ink-muted"
                >
                  {label}
                </span>
              ))}
            </>
          }
          footer={`Owner: ${selectedThread.ownerId} · Due ${formatDate(selectedThread.dueDate)} · Demo data only; nothing is sent.`}
        >
          {selectedThread.threadId === "T-STEEL" && selectedThread.alert ? (
            <WarningNote
              title="Steel terms mismatch - 2,600 t vs 2,000 t"
              sourceIds={["E033", "E034"]}
              className="mb-4"
            >
              {selectedThread.alert}
            </WarningNote>
          ) : null}

          <div className="space-y-5">
            <DetailSection title={`Emails (${selectedEmails.length})`}>
              <div className="space-y-3">
                {selectedEmails.map((email) => {
                  const selectedEmail = selectedEmailId === email.email_id;
                  const createdTask = tasks.find(
                    (task) => task.createdFrom?.id === email.email_id,
                  );
                  return (
                    <article
                      key={email.email_id}
                      id={`email-${email.email_id}`}
                      aria-label={`Email ${email.email_id}: ${email.subject}`}
                      className={cn(
                        "relative rounded-control border bg-canvas/25 p-4",
                        selectedEmail
                          ? "border-accent/60 before:absolute before:inset-y-4 before:left-0 before:w-[2px] before:bg-accent before:content-['']"
                          : "border-line",
                      )}
                    >
                      <header className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-meta text-ink-subtle">
                            From {displayName(email.from)} · To {recipientLine(email.to)}
                            {email.cc?.length ? ` · Cc ${recipientLine(email.cc)}` : ""}
                          </p>
                          <h3 className="mt-1 text-subheading text-ink">
                            {email.subject}
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <SourceChip id={email.email_id} interactive={false} />
                          <StatusBadge
                            label={email.mailbox === "sent" ? "Sent" : "Inbox"}
                            tone="neutral"
                          />
                          <span className="text-meta text-ink-muted">
                            {formatDate(email.datetime, { weekday: true, year: true, time: true })}
                          </span>
                        </div>
                      </header>

                      <div className="mt-3 whitespace-pre-line text-body text-ink">
                        {email.body}
                      </div>

                      <footer className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                        {email.labels?.map((label) => (
                          <span
                            key={label}
                            className="rounded-chip border border-line px-1.5 py-0.5 font-mono text-[10px] leading-4 text-ink-muted"
                          >
                            {label}
                          </span>
                        ))}
                        {email.attachments?.map((attachment) => (
                          <span
                            key={attachment}
                            className="inline-flex items-center rounded-chip border border-line px-1.5 py-0.5 font-mono text-[10px] leading-4 text-ink-muted"
                          >
                            {attachment}
                          </span>
                        ))}
                        {primaryOpenTask ? (
                          <>
                            <Button
                              as={Link}
                              href={`/tasks?task=${primaryOpenTask.task_id}`}
                              variant="secondary"
                              size="sm"
                            >
                              Open {primaryOpenTask.task_id}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={Plus}
                              onClick={() => setConfirmTaskEmail(email)}
                            >
                              Create another task
                            </Button>
                            {createdTask &&
                            createdTask.task_id !== primaryOpenTask.task_id ? (
                              <span className="inline-flex items-center gap-1.5">
                                <StatusBadge
                                  label={`Task ${createdTask.task_id} created`}
                                  tone="neutral"
                                />
                                <Link
                                  href={`/tasks?task=${createdTask.task_id}`}
                                  className="text-meta font-medium text-accent-strong hover:underline"
                                >
                                  Open {createdTask.task_id}
                                </Link>
                              </span>
                            ) : null}
                          </>
                        ) : createdTask ? (
                          <span className="inline-flex items-center gap-1.5">
                            <StatusBadge
                              label={`Task ${createdTask.task_id} created`}
                              tone="neutral"
                            />
                            <Link
                              href={`/tasks?task=${createdTask.task_id}`}
                              className="text-meta font-medium text-accent-strong hover:underline"
                            >
                              Open {createdTask.task_id}
                            </Link>
                          </span>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={Plus}
                            onClick={() => setTaskDialogEmail(email)}
                          >
                            Create task
                          </Button>
                        )}
                      </footer>
                    </article>
                  );
                })}
              </div>
            </DetailSection>

            <DetailSection title="Sample AI summary">
              <AiBlock label="Sample AI summary">
                <ul className="list-disc space-y-2 pl-4">
                  {selectedThread.summary?.map((line, index) => (
                    <li key={index}>
                      <CitedText text={line} sourceIds={threadSourceIds} />
                    </li>
                  ))}
                </ul>
              </AiBlock>
            </DetailSection>

            <div className="grid gap-4 md:grid-cols-2">
              <DetailSection title="Business impact">
                <ul className="space-y-2 text-secondary text-ink-muted">
                  {(selectedThread.businessImpact ?? []).map((line, index) => (
                    <li key={index} className="flex gap-2">
                      <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-subtle/70" />
                      <CitedText text={line} sourceIds={threadSourceIds} />
                    </li>
                  ))}
                </ul>
              </DetailSection>

              <DetailSection title="Action required">
                <p className="text-body text-ink">
                  {selectedThread.actionRequired}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {threadSourceIds.map((sourceId) => (
                    <SourceChip key={sourceId} id={sourceId} />
                  ))}
                </div>
                {selectedThread.needsCeoDecision ? (
                  <p className="mt-3 text-meta text-ink-muted">
                    {decisionCleared
                      ? decisionClearedBy === "reply"
                        ? "Reply approved in demo: cleared from pending decisions (nothing sent)."
                        : "Linked decision task is Done: cleared from pending decisions in demo."
                      : "Approval clears this pending decision only for the Hartmann quotation; steel (TK005) and MPCB (TK002) clear when their tasks are marked Done in Tasks."}
                  </p>
                ) : null}
              </DetailSection>
            </div>

            <DetailSection title="Related SOP">
              {linkedSopCount === 0 ? (
                <WarningNote title="No approved SOP">
                  No approved SOP is linked to this thread. Draft or outdated versions are not guidance.
                </WarningNote>
              ) : (
                <div className="space-y-2">
                  {sopStatus.approved.length === 0 ? (
                    <WarningNote title="No approved SOP">
                      No approved SOP covers this thread. Draft or outdated versions are not guidance.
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
                      {sop.title} (version {sop.version}) - retained for history only; never guidance.
                    </WarningNote>
                  ))}
                </div>
              )}
            </DetailSection>

            <DetailSection title="Suggested reply">
              <div className="rounded-card border border-line bg-surface-muted/40 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-mono text-[11px] font-medium leading-4 text-ink-muted">
                    <span className="datum-mark" aria-hidden="true" />
                    Sample AI suggested reply
                  </span>
                  <StatusBadge
                    label={replyApproved ? "Approved in demo" : "Draft"}
                    tone={replyApproved ? "accent" : "neutral"}
                  />
                </div>
                <label htmlFor={`reply-${selectedThread.id}`} className="sr-only">
                  Suggested reply text
                </label>
                <textarea
                  id={`reply-${selectedThread.id}`}
                  rows={8}
                  value={replyState?.text ?? ""}
                  onChange={(event) => editReply(selectedThread.id, event.target.value)}
                  className="w-full rounded-control border border-line bg-surface p-3 text-body text-ink transition-colors duration-150 focus:border-accent"
                />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    icon={CircleCheck}
                    onClick={handleApproveReply}
                    disabled={replyApproved || !(replyState?.text ?? "").trim()}
                  >
                    {replyApproved ? "Approved in demo" : "Approve reply"}
                  </Button>
                  <span className="text-meta text-ink-muted">
                    Editing the text returns the reply to Draft.
                  </span>
                </div>
                {replyApproved ? (
                  <p
                    role="status"
                    className="mt-3 border-l-2 border-accent/50 pl-3 text-secondary text-accent-strong"
                  >
                    Approved in demo. Demo only, nothing sent.
                  </p>
                ) : (
                  <p className="mt-3 text-meta text-ink-muted">
                    Demo only - nothing sent. Refresh resets all changes.
                  </p>
                )}
              </div>
            </DetailSection>
          </div>
        </DetailPanel>
      </div>
    );
  }

  return (
    <AppShell
      badges={{ mail: mailBadgeCount, tasks: tasksBadgeCount }}
      related={({ onClose }) => (
        <RelatedPanel
          groups={relatedGroups}
          contextLabel={
            selectedThread ? `Thread · ${selectedThread.subject}` : "Mail"
          }
          onClose={onClose}
          emptyTitle="Nothing linked yet"
          emptyDescription="Related mail, calendar, tasks and chats appear when a thread is selected."
        />
      )}
      relatedCount={relatedCount}
    >
      <div className="space-y-6 md:space-y-7">
        <PageHeader
          eyebrow="CEO desk · Mail"
          title="Mail"
          description="Priority threads, evidence and decision-ready replies for the CEO desk. Sample data only; saved replies persist in the demo database."
        />

        <section
          aria-label="Mail filters"
          className="rounded-card border border-line bg-surface p-4"
        >
          <div className="grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-end">
            <div>
              <p className="mb-1.5 text-meta font-medium text-ink-muted">Mailbox</p>
              <SegmentedControl
                ariaLabel="Mailbox view"
                options={viewOptions}
                value={view}
                onChange={(value) => setParams({ view: value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <SelectField
                label="Priority"
                value={priorityParam}
                onChange={(event) => setParams({ priority: event.target.value })}
                options={priorityOptions}
              />
              <SelectField
                label="Label"
                value={labelParam}
                onChange={(event) => setParams({ label: event.target.value })}
                options={labelOptions}
              />
              <SelectField
                label="Sort"
                value={sortParam}
                onChange={(event) => setParams({ sort: event.target.value })}
                options={SORT_OPTIONS}
              />
            </div>
          </div>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          <div className={cn(detailActive ? "hidden lg:block" : "block")}>
            {threadList}
          </div>
          <div className={cn(detailActive ? "block" : "hidden lg:block", "min-w-0")}>
            {detailActive ? (
              <div className="mb-3 lg:hidden">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ArrowLeft}
                  onClick={clearThreadSelection}
                >
                  Back to threads
                </Button>
              </div>
            ) : null}
            {detailBody}
          </div>
        </div>
      </div>

      <CreateTaskDialog
        key={taskDialogEmail?.email_id ?? "closed-task-dialog"}
        open={Boolean(taskDialogEmail && selectedThread)}
        email={taskDialogEmail}
        thread={selectedThread}
        onClose={() => setTaskDialogEmail(null)}
      />

      <Dialog
        open={Boolean(confirmTaskEmail)}
        onClose={() => setConfirmTaskEmail(null)}
        title="Create another task?"
        description={`This thread already has a linked open task (${primaryOpenTask?.task_id ?? "open task"}).`}
        bodyClassName="p-4 md:p-5"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmTaskEmail(null)}>
              Cancel
            </Button>
            <Button
              icon={Plus}
              onClick={() => {
                const email = confirmTaskEmail;
                setConfirmTaskEmail(null);
                setTaskDialogEmail(email);
              }}
            >
              Continue to create task
            </Button>
          </>
        }
      >
        <p className="text-body text-ink">
          Creating another task will add a second open task to this thread in
          the demo database. Nothing is sent and no task is auto-completed.
        </p>
      </Dialog>
    </AppShell>
  );
}

function CreateTaskDialog({ open, email, thread, onClose }) {
  const { createTaskFromEmail } = useWorkspace();
  const { toast } = useToast();
  const contacts = getContacts();
  const [title, setTitle] = useState(
    () => email?.subject ?? "Follow up email",
  );
  const [ownerKey, setOwnerKey] = useState(
    () => thread?.ownerId ?? "vikram",
  );
  const [dueDate, setDueDate] = useState(
    () => thread?.dueDate ?? DEMO_TODAY,
  );
  const [priority, setPriority] = useState(
    () => thread?.priority ?? "medium",
  );

  if (!email || !thread) return null;

  const ownerOptions = contacts.map((contact) => ({
    value: contact.key,
    label: contact.name,
  }));
  const priorityOptions = ["high", "medium", "low"].map((value) => ({
    value,
    label: PRIORITY_LABELS[value] ?? value,
  }));

  async function handleSubmit(event) {
    event.preventDefault();
    const task = await createTaskFromEmail(thread, email, {
      title,
      ownerKey,
      dueDate,
      priority,
    });
    if (!task) return;
    toast({
      tone: "success",
      title: `Task ${task.task_id} created in demo`,
      description: "Saved to the demo database; status is Not started. Nothing was sent.",
    });
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create task from email"
      description={`Prefilled from ${email.email_id}. Saved to the demo database; nothing is sent and the task is never auto-completed.`}
      bodyClassName="p-4 md:p-5"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="create-task-form" icon={Plus}>
            Create task in demo
          </Button>
        </>
      }
    >
      <form id="create-task-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="create-task-title" className="text-meta font-medium text-ink-muted">
            Task title
          </label>
          <input
            id="create-task-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            className="mt-1.5 h-10 w-full rounded-control border border-line bg-surface px-3 text-body text-ink transition-colors duration-150 focus:border-accent"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Owner"
            value={ownerKey}
            onChange={(event) => setOwnerKey(event.target.value)}
            options={ownerOptions}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="create-task-due" className="text-meta font-medium text-ink-muted">
              Due date
            </label>
            <input
              id="create-task-due"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              required
              className="h-10 w-full rounded-control border border-line bg-surface px-3 text-body text-ink transition-colors duration-150 focus:border-accent"
            />
          </div>
        </div>
        <SelectField
          label="Priority"
          value={priority}
          onChange={(event) => setPriority(event.target.value)}
          options={priorityOptions}
        />
        <div>
          <p className="text-meta font-medium text-ink-muted">Linked source</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <SourceChip id={email.email_id} interactive={false} />
            <span className="text-meta text-ink-muted">
              Status starts as Not started; no automatic completion.
            </span>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
