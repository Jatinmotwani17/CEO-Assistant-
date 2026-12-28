"use client";

import { Dialog } from "./Dialog";
import { SourceChip } from "./SourceChip";
import { StatusBadge } from "./StatusBadge";
import { CeoOnlyBadge } from "./CeoOnlyBadge";
import { WarningNote } from "./WarningNote";
import { EmptyState } from "./EmptyState";
import { getSourceById } from "@/services";
import { formatDate } from "@/lib/dates";
import { FileText } from "lucide-react";

function humanize(value) {
  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function sopTone(status) {
  if (status === "approved") return "low";
  if (status === "draft") return "medium";
  if (status === "outdated") return "critical";
  return "neutral";
}

function renderPrimitiveFields(record) {
  if (!record || typeof record !== "object") return [];
  return Object.entries(record).filter(([key, value]) => {
    if (["access", "sample", "label"].includes(key)) return false;
    if (Array.isArray(value)) return value.every((item) => typeof item === "string" || typeof item === "number");
    return typeof value === "string" || typeof value === "number";
  });
}

export function EvidenceDrawer({ sourceId, onClose }) {
  const record = sourceId ? getSourceById(sourceId) : null;
  const isChat = Boolean(sourceId && /^WA:/.test(sourceId));
  const isSms = Boolean(sourceId && /^S\d+$/.test(sourceId));
  const isSop = Boolean(sourceId && /^SOP-/.test(sourceId));

  let title = "Evidence";
  let description = sourceId ?? "";
  let body = null;

  if (!sourceId) {
    body = null;
  } else if (!record) {
    body = (
      <EmptyState
        compact
        icon={FileText}
        title="Evidence not found"
        description={`No curated record matches ${sourceId}.`}
      />
    );
  } else if (isChat) {
    title = "Chat evidence";
    description = `${record.chat_name} · business messages only`;
    const messages = record.messages ?? [];
    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <SourceChip id={sourceId} interactive={false} />
          <StatusBadge label="Business WhatsApp" tone="neutral" />
          {record.access === "ceo-only" ? <CeoOnlyBadge /> : null}
        </div>
        <p className="text-meta text-ink-muted">
          {record.participants?.join(", ")} · {messages.length} message{messages.length === 1 ? "" : "s"}
        </p>
        <ol className="space-y-3">
          {messages.map((message) => (
            <li
              key={message.message_id}
              className="rounded-control border border-line bg-surface p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-meta font-semibold text-ink">
                  {message.sender}
                </span>
                <span className="text-meta text-ink-subtle">
                  {formatDate(message.datetime, {
                    weekday: true,
                    year: true,
                    time: true,
                  })}
                </span>
              </div>
              <p className="mt-1.5 whitespace-pre-line text-secondary text-ink">
                {message.text}
              </p>
              <p className="mt-1.5 text-meta text-ink-subtle">
                {message.message_id}
              </p>
            </li>
          ))}
        </ol>
      </div>
    );
  } else if (isSms) {
    title = "SMS evidence";
    description = `${record.sender_id} · ${formatDate(record.datetime, {
      weekday: true,
      year: true,
      time: true,
    })}`;
    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <SourceChip id={sourceId} interactive={false} />
          <StatusBadge label="Business SMS" tone="neutral" />
          {record.access === "ceo-only" ? <CeoOnlyBadge /> : null}
        </div>
        <div className="rounded-control border border-line bg-surface p-4">
          <p className="text-meta font-medium text-ink-muted">
            From {record.sender_id}
          </p>
          <p className="mt-1.5 whitespace-pre-line text-body text-ink">
            {record.text}
          </p>
          <p className="mt-2 text-meta text-ink-subtle">
            {formatDate(record.datetime, {
              weekday: true,
              year: true,
              time: true,
            })}
          </p>
        </div>
        {record.relatedIds?.length ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {record.relatedIds.map((id) => (
              <SourceChip key={id} id={id} interactive={false} />
            ))}
          </div>
        ) : null}
      </div>
    );
  } else if (isSop) {
    title = "SOP viewer";
    description = record.label ?? "Sample SOP, not company policy";
    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <SourceChip id={sourceId} interactive={false} />
          <StatusBadge
            label={humanize(record.status)}
            tone={sopTone(record.status)}
          />
          {record.access === "ceo-only" ? <CeoOnlyBadge /> : null}
        </div>
        <p className="text-subheading text-ink">{record.title}</p>
        <p className="inline-flex rounded-chip border border-dashed border-accent/55 px-2.5 py-1.5 font-mono text-[11px] font-medium leading-4 text-accent-strong">
          {record.label ?? "Sample SOP, not company policy"}
        </p>
        {record.status !== "approved" ? (
          <WarningNote
            title={
              record.status === "draft"
                ? "Draft SOP - not company guidance"
                : "Outdated SOP - do not use"
            }
          >
            {record.status === "draft"
              ? "Draft only; not company guidance."
              : "Retained for history only; never guidance."}
          </WarningNote>
        ) : null}
        <dl className="grid grid-cols-2 gap-2 text-secondary">
          <div>
            <dt className="text-meta text-ink-subtle">Department</dt>
            <dd className="text-ink">{record.department}</dd>
          </div>
          <div>
            <dt className="text-meta text-ink-subtle">Owner</dt>
            <dd className="text-ink">{record.owner}</dd>
          </div>
          <div>
            <dt className="text-meta text-ink-subtle">Plant</dt>
            <dd className="text-ink">{record.plant}</dd>
          </div>
          <div>
            <dt className="text-meta text-ink-subtle">Version</dt>
            <dd className="text-ink">v{record.version}</dd>
          </div>
          <div>
            <dt className="text-meta text-ink-subtle">Effective date</dt>
            <dd className="text-ink">{formatDate(record.effectiveDate)}</dd>
          </div>
        </dl>
        <div className="space-y-4">
          {(record.sections ?? []).map((section, index) => (
            <section key={index}>
              <h3 className="text-subheading text-ink">{section.heading}</h3>
              <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-secondary text-ink">
                {(section.steps ?? []).map((step, stepIndex) => (
                  <li key={stepIndex}>{step}</li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </div>
    );
  } else {
    title =
      record.title ??
      record.task ??
      record.headline ??
      record.pm_id ??
      record.die_id ??
      sourceId;
    description = sourceId;
    const fields = renderPrimitiveFields(record);
    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <SourceChip id={sourceId} interactive={false} />
          {record.access === "ceo-only" ? <CeoOnlyBadge /> : null}
          {record.severity ? (
            <StatusBadge label={humanize(record.severity)} tone="neutral" />
          ) : null}
        </div>
        <p className="text-subheading text-ink">
          {record.title ?? record.task ?? record.headline ?? sourceId}
        </p>
        <dl className="grid gap-2 text-secondary sm:grid-cols-2">
          {fields.map(([key, value]) => (
            <div key={key} className="rounded-control border border-line bg-surface-muted/40 p-2.5">
              <dt className="text-meta text-ink-subtle">{humanize(key)}</dt>
              <dd className="mt-0.5 whitespace-pre-line text-ink">
                {Array.isArray(value) ? value.join(", ") : String(value)}
              </dd>
            </div>
          ))}
        </dl>
        {record.relatedIds?.length ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {record.relatedIds.map((id) => (
              <SourceChip key={id} id={id} interactive={false} />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <Dialog
      open={Boolean(sourceId)}
      onClose={onClose}
      variant="drawer-right"
      title={title}
      description={description}
      bodyClassName="p-4 xl:p-5"
    >
      {body}
    </Dialog>
  );
}
