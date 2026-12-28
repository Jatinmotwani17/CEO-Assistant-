"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { CeoOnlyBadge } from "@/components/ui/CeoOnlyBadge";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { SourceChip } from "@/components/ui/SourceChip";
import { useWorkspace } from "@/features/workspace/WorkspaceProvider";
import {
  getCalendarEvents,
  getChats,
  getCompetitors,
  getCompetitorUpdates,
  getEmails,
  getMeetings,
  getSms,
  getSops,
} from "@/services";
import { formatDate, formatTime } from "@/lib/dates";
import { MEETING_EVENT } from "@/lib/sourceTargets";
import { TASK_STATUS_LABELS } from "@/lib/constants";
import { cn } from "@/lib/cn";

function termsMatch(values, terms) {
  const hay = values
    .flat()
    .filter((value) => value !== null && value !== undefined && value !== "")
    .join(" ")
    .toLowerCase();
  return terms.every((term) => hay.includes(term));
}

export function SearchDialog({ open, onClose }) {
  const router = useRouter();
  const { threads, tasks, openEvidence } = useWorkspace();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [expandedGroups, setExpandedGroups] = useState({});
  const inputRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (open) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      const frame = window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(frame);
    }
    const previous = previousFocusRef.current;
    previousFocusRef.current = null;
    if (previous && typeof previous.focus === "function") {
      const frame = window.requestAnimationFrame(() => previous.focus());
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, [open]);

  const trimmed = query.trim();
  const terms = trimmed.toLowerCase().split(/\s+/).filter(Boolean);

  const emails = getEmails();
  const calendarEvents = getCalendarEvents();
  const competitors = getCompetitors();
  const competitorUpdates = getCompetitorUpdates();
  const chats = getChats();
  const sms = getSms();
  const sops = getSops();
  const meetings = getMeetings();

  let groups = [];
  if (trimmed) {
    const emailThreadMap = new Map();
    for (const email of emails) {
      if (!emailThreadMap.has(email.thread_id)) emailThreadMap.set(email.thread_id, []);
      emailThreadMap.get(email.thread_id).push(email);
    }

    const mailItems = [];
    for (const thread of threads) {
      const threadEmails = emailThreadMap.get(thread.threadId) ?? [];
      const matchingEmails = threadEmails.filter((email) =>
        termsMatch(
          [
            email.email_id,
            email.subject,
            email.body,
            email.from?.name,
            email.from?.email,
            ...(email.to ?? []).map((person) => person.name),
            ...(email.cc ?? []).map((person) => person.name),
            ...(email.labels ?? []),
          ],
          terms,
        ),
      );
      const threadMatches = termsMatch(
        [
          thread.threadId,
          thread.subject,
          ...(thread.summary ?? []),
          ...(thread.businessImpact ?? []),
          thread.actionRequired,
          ...(thread.labels ?? []),
        ],
        terms,
      );
      if (threadMatches || matchingEmails.length > 0) {
        const email = matchingEmails[0] ?? threadEmails[0] ?? null;
        mailItems.push({
          id: thread.id,
          title: thread.subject,
          description: email
            ? `${email.email_id} · ${email.subject}`
            : thread.actionRequired,
          sourceId: email?.email_id,
          ceoOnly: thread.access === "ceo-only" || email?.access === "ceo-only",
          onSelect: () =>
            router.push(
              `/mail?thread=${thread.threadId}${email ? `&email=${email.email_id}` : ""}`,
            ),
        });
      }
    }

    const calendarItems = [];
    for (const event of calendarEvents) {
      if (
        termsMatch(
          [
            event.event_id,
            event.title,
            event.notes,
            event.location,
            event.organiser,
            ...(event.attendees ?? []),
            event.status,
            event.category,
          ],
          terms,
        )
      ) {
        calendarItems.push({
          id: event.event_id,
          title: event.title,
          description: `${formatDate(event.start, { weekday: true, year: true })} · ${formatTime(event.start)} IST · ${event.status}`,
          sourceId: event.event_id,
          ceoOnly: event.access === "ceo-only",
          sample: event.sample === true,
          onSelect: () => router.push(`/calendar?event=${event.event_id}`),
        });
      }
    }
    for (const meeting of meetings) {
      if (
        termsMatch(
          [
            meeting.meeting_id,
            meeting.title,
            ...(meeting.segments ?? []).map(
              (segment) => `${segment.speaker} ${segment.text}`,
            ),
          ],
          terms,
        )
      ) {
        const eventId = MEETING_EVENT[meeting.meeting_id];
        if (eventId) {
          calendarItems.push({
            id: meeting.meeting_id,
            title: `Meeting recording · ${meeting.title ?? meeting.meeting_id}`,
            description: `${meeting.meeting_id} · ${formatDate(meeting.start, { weekday: true, year: true })}`,
            sourceId: meeting.meeting_id,
            ceoOnly: meeting.access === "ceo-only",
            onSelect: () => router.push(`/calendar?event=${eventId}`),
          });
        }
      }
    }

    const taskItems = tasks
      .filter((task) =>
        termsMatch(
          [
            task.task_id,
            task.title,
            task.summary,
            task.owner,
            task.category,
            task.status,
            task.priority,
            task.dueDate,
            ...(task.blockers ?? []),
            ...(task.dependsOn ?? []),
            task.nextStep,
          ],
          terms,
        ),
      )
      .map((task) => ({
        id: task.task_id,
        title: task.title,
        description: `${task.owner} · due ${task.dueDate ? formatDate(task.dueDate) : "No date set"} · ${TASK_STATUS_LABELS[task.status] ?? task.status}`,
        sourceId: task.task_id,
        ceoOnly: task.access === "ceo-only",
        onSelect: () => router.push(`/tasks?task=${task.task_id}`),
      }));

    const competitorItems = [];
    for (const competitor of competitors) {
      if (
        termsMatch(
          [
            competitor.competitor_id,
            competitor.name,
            competitor.shortName,
            competitor.segment,
            competitor.hq,
            competitor.whyItMatters,
            ...(competitor.watchItems ?? []),
          ],
          terms,
        )
      ) {
        competitorItems.push({
          id: competitor.competitor_id,
          title: competitor.name,
          description: `${competitor.segment} · fictional sample profile`,
          sourceId: competitor.competitor_id,
          sample: true,
          onSelect: () =>
            router.push(`/competitors?competitor=${competitor.competitor_id}`),
        });
      }
    }
    for (const update of competitorUpdates) {
      if (
        termsMatch(
          [
            update.update_id,
            update.competitor_id,
            update.headline,
            update.summary,
            update.implication,
            update.action,
            update.category,
          ],
          terms,
        )
      ) {
        competitorItems.push({
          id: update.update_id,
          title: update.headline,
          description: `${update.update_id} · ${formatDate(update.publishedAt)} · ${update.category}`,
          sourceId: update.update_id,
          sample: true,
          onSelect: () =>
            router.push(
              `/competitors?competitor=${update.competitor_id}&update=${update.update_id}`,
            ),
        });
      }
    }

    const chatSmsItems = [];
    for (const chat of chats) {
      const matchingMessage = (chat.messages ?? []).find((message) =>
        termsMatch(
          [message.message_id, message.sender, message.text],
          terms,
        ),
      );
      if (
        matchingMessage ||
        termsMatch(
          [
            chat.sourceId,
            chat.chat_name,
            ...(chat.participants ?? []),
          ],
          terms,
        )
      ) {
        chatSmsItems.push({
          id: chat.sourceId,
          title: chat.chat_name,
          description: matchingMessage
            ? `${matchingMessage.message_id} · ${String(matchingMessage.text).slice(0, 90)}`
            : `${(chat.messages ?? []).length} business messages · opens evidence drawer`,
          sourceId: chat.sourceId,
          ceoOnly: chat.access === "ceo-only",
          onSelect: () => openEvidence(chat.sourceId),
        });
      }
    }
    for (const message of sms) {
      if (
        termsMatch(
          [
            message.sms_id,
            message.sender_id,
            message.text,
            message.datetime,
          ],
          terms,
        )
      ) {
        chatSmsItems.push({
          id: message.sms_id,
          title: String(message.text).slice(0, 78),
          description: `${message.sms_id} · ${message.sender_id} · ${formatDate(message.datetime, { year: true })}`,
          sourceId: message.sms_id,
          ceoOnly: message.access === "ceo-only",
          onSelect: () => openEvidence(message.sms_id),
        });
      }
    }

    const sopItems = sops
      .filter((sop) =>
        termsMatch(
          [
            sop.id,
            sop.title,
            sop.department,
            sop.owner,
            sop.plant,
            sop.version,
            sop.status,
            ...(sop.sections ?? []).flatMap((section) => [
              section.heading,
              ...(section.steps ?? []),
            ]),
          ],
          terms,
        ),
      )
      .map((sop) => ({
        id: sop.id,
        title: sop.title,
        description: `${sop.status} · v${sop.version} · Sample SOP, not company policy`,
        sourceId: sop.id,
        sample: true,
        ceoOnly: sop.access === "ceo-only",
        onSelect: () => openEvidence(sop.id),
      }));

    groups = [
      { key: "mail", label: "Mail", items: mailItems },
      { key: "calendar", label: "Calendar", items: calendarItems },
      { key: "tasks", label: "Tasks", items: taskItems },
      {
        key: "competitors",
        label: "Competitors",
        items: competitorItems,
      },
      {
        key: "chats-sms",
        label: "Chats & SMS",
        items: chatSmsItems,
      },
      { key: "sops", label: "SOPs", items: sopItems },
    ].filter((group) => group.items.length > 0);
  }

  const SEARCH_GROUP_LIMIT = 6;
  let runningIndex = 0;
  const groupsWithIndex = groups.map((group) => {
    const expanded = Boolean(expandedGroups[group.key]);
    const visibleItems = expanded
      ? group.items
      : group.items.slice(0, SEARCH_GROUP_LIMIT);
    return {
      ...group,
      total: group.items.length,
      hiddenCount: Math.max(0, group.items.length - SEARCH_GROUP_LIMIT),
      expanded,
      items: visibleItems.map((item) => ({
        ...item,
        flatIndex: runningIndex++,
      })),
    };
  });
  const flatItems = groupsWithIndex.flatMap((group) => group.items);
  const safeActiveIndex = flatItems.length
    ? Math.min(activeIndex, flatItems.length - 1)
    : 0;

  useEffect(() => {
    if (!open || flatItems.length === 0) return;
    const element = document.getElementById(`search-result-${safeActiveIndex}`);
    if (element) element.scrollIntoView({ block: "nearest" });
  }, [open, safeActiveIndex, trimmed, flatItems.length]);

  function handleClose() {
    setQuery("");
    setActiveIndex(0);
    setExpandedGroups({});
    onClose?.();
  }

  function chooseItem(item) {
    if (!item) return;
    handleClose();
    item.onSelect?.();
  }

  function handleKeyDown(event) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((current) => (current + 1) % flatItems.length);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex(
          (current) => (current - 1 + flatItems.length) % flatItems.length,
        );
      }
    } else if (event.key === "Enter") {
      if (flatItems[safeActiveIndex]) {
        event.preventDefault();
        chooseItem(flatItems[safeActiveIndex]);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      handleClose();
    }
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      variant="center"
      showHeader={false}
      ariaLabel="Search everything"
      className="max-w-xl"
    >
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <Search
          size={16}
          aria-hidden="true"
          className="shrink-0 text-ink-subtle"
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
            setExpandedGroups({});
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search"
          aria-label="Search everything"
          aria-controls="search-results"
          aria-activedescendant={
            flatItems.length > 0 ? `search-result-${safeActiveIndex}` : undefined
          }
          className="h-11 min-w-0 flex-1 rounded-control bg-transparent px-1 text-body text-ink placeholder:text-ink-subtle focus-visible:outline-none lg:h-9"
        />
        <kbd className="hidden rounded-chip border border-line bg-canvas px-1.5 py-0.5 text-[10px] font-medium leading-4 text-ink-subtle sm:inline">
          Esc
        </kbd>
        <IconButton
          icon={X}
          label="Close search"
          variant="ghost"
          onClick={handleClose}
        />
      </div>

      <div className="p-4">
        {!trimmed ? (
          <div className="space-y-2 px-1 py-1 text-secondary text-ink-muted">
            <p className="font-medium text-ink">Search the workspace</p>
            <p>
              Mail, calendar, tasks, sample competitors, business chats/SMS and
              SOPs. Try a customer, part or source ID such as E042, C027, TK003,
              WA:dm_sunita or SOP-PM-DEFFERAL.
            </p>
            <p className="text-meta text-ink-subtle">
              Use ↑ / ↓ to move through results, Enter to open and Esc to close.
              Ctrl K or ⌘K opens search anywhere.
            </p>
          </div>
        ) : groupsWithIndex.length === 0 ? (
          <EmptyState
            compact
            icon={Search}
            title="No matches"
            description={`Nothing found for “${trimmed}”. Try a broader term or a source ID.`}
          />
        ) : (
          <div id="search-results" className="max-h-[60vh] space-y-4 overflow-y-auto">
            {groupsWithIndex.map((group) => (
              <section key={group.key} aria-label={group.label}>
                <div className="flex items-center justify-between px-2 pb-1">
                  <p className="font-mono text-[11px] font-medium leading-4 text-ink-subtle">
                    {group.label}
                  </p>
                  <span className="font-mono text-meta text-ink-subtle tabular-nums">
                    {group.expanded || group.hiddenCount === 0
                      ? group.total
                      : `${group.items.length} of ${group.total}`}
                  </span>
                </div>
                <ul role="list" className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = item.flatIndex === safeActiveIndex;
                    return (
                      <li key={item.id}>
                        <button
                          id={`search-result-${item.flatIndex}`}
                          type="button"
                          onMouseEnter={() => setActiveIndex(item.flatIndex)}
                          onClick={() => chooseItem(item)}
                          className={cn(
                            "relative flex w-full items-start gap-2 rounded-control px-2 py-2 text-left transition-colors duration-150",
                            active
                              ? "bg-surface-muted before:absolute before:inset-y-2 before:left-0 before:w-[2px] before:bg-accent before:content-['']"
                              : "hover:bg-surface-muted/60",
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="text-body font-medium text-ink">
                                {item.title}
                              </span>
                              {item.ceoOnly ? <CeoOnlyBadge /> : null}
                              {item.sample ? (
                                <SourceChip
                                  id="Sample"
                                  type="sample"
                                  sample
                                  interactive={false}
                                />
                              ) : null}
                            </span>
                            {item.description ? (
                              <span className="mt-0.5 block text-secondary text-ink-muted">
                                {item.description}
                              </span>
                            ) : null}
                          </span>
                          {item.sourceId ? (
                            <SourceChip
                              id={item.sourceId}
                              interactive={false}
                            />
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {group.hiddenCount > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGroups((current) => ({
                        ...current,
                        [group.key]: !current[group.key],
                      }))
                    }
                    className="mt-1 inline-flex min-h-11 w-full items-center justify-center rounded-control border border-line bg-surface px-2 py-1.5 text-meta font-medium text-accent-strong transition-colors duration-150 hover:bg-surface-muted lg:min-h-0"
                  >
                    {group.expanded
                      ? "Show fewer"
                      : `Show more (${group.hiddenCount} more)`}
                  </button>
                ) : null}
              </section>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  );
}
