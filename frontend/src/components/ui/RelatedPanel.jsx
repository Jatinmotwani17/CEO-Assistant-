"use client";

import { useId } from "react";
import { ChevronRight, Layers, Link2, X } from "lucide-react";
import { DataList, DataListRow } from "./DataList";
import { EmptyState } from "./EmptyState";
import { IconButton } from "./IconButton";
import { LoadingState } from "./LoadingState";
import { SourceChip } from "./SourceChip";
import { cn } from "@/lib/cn";

/**
 * Right-rail / slide-over panel listing everything connected to the record in
 * focus. Related groups are resolved by the caller (workspace layer) so this
 * component stays purely presentational.
 *
 * groups: [{ key, label, icon: LucideIcon, items: [{
 *   id, title, description, meta, sourceId | sourceIds, badge,
 *   href | onClick
 * }] }]
 *
 * Counts (total and per group) are derived from the items that are passed in.
 */
export function RelatedPanel({
  groups = [],
  contextLabel,
  onClose,
  loading = false,
  emptyTitle = "Nothing linked yet",
  emptyDescription = "Related mail, meetings, tasks and records will appear here as they are connected.",
  className,
}) {
  const baseId = useId();
  const visibleGroups = groups.filter(
    (group) => Array.isArray(group.items) && group.items.length > 0,
  );
  const total = groups.reduce(
    (sum, group) => sum + (Array.isArray(group.items) ? group.items.length : 0),
    0,
  );
  const totalLabel =
    total === 1 ? "1 linked item" : `${total} linked items`;

  return (
    <section
      aria-label="Related items"
      className={cn("flex flex-col gap-4", className)}
    >
      <header className="flex items-start justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <h2 className="text-heading text-ink">Related</h2>
            {!loading && total > 0 ? (
              <span
                className="font-mono text-meta text-ink-subtle tabular-nums"
                aria-label={totalLabel}
              >
                {total}
              </span>
            ) : null}
          </div>
          {contextLabel ? (
            <p className="mt-1 line-clamp-2 text-meta text-ink-muted">
              {contextLabel}
            </p>
          ) : null}
        </div>
        {onClose ? (
          <IconButton
            icon={X}
            label="Close related panel"
            variant="ghost"
            onClick={onClose}
          />
        ) : null}
      </header>

      {loading ? (
        <LoadingState variant="panel" label="Loading related items" />
      ) : total === 0 ? (
        <EmptyState
          compact
          icon={Link2}
          title={emptyTitle}
          description={emptyDescription}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {visibleGroups.map((group, groupIndex) => {
            const Icon = group.icon ?? Layers;
            const groupKey = group.key ?? group.label;
            const headingId = `${baseId}-group-${groupIndex}`;
            const items = group.items;
            const itemCountLabel =
              items.length === 1 ? "1 item" : `${items.length} items`;

            return (
              <section
                key={groupKey}
                aria-labelledby={headingId}
                className="border-t border-line pt-3 first:border-t-0 first:pt-0"
              >
                <div className="flex items-center gap-2 px-3 pb-2">
                  <Icon
                    size={16}
                    aria-hidden="true"
                    className="shrink-0 text-ink-subtle"
                  />
                  <h3
                    id={headingId}
                    className="font-mono text-[11px] font-medium leading-4 text-ink-muted"
                  >
                    {group.label}
                  </h3>
                  <span
                    className="ml-auto font-mono text-[11px] leading-4 text-ink-subtle tabular-nums"
                    aria-label={itemCountLabel}
                  >
                    {items.length}
                  </span>
                </div>

                <DataList
                  items={items}
                  getKey={(item) => `${String(groupKey)}-${item.id}`}
                  renderItem={(item) => {
                    const sourceIds = Array.isArray(item.sourceIds)
                      ? item.sourceIds
                      : item.sourceId
                        ? [item.sourceId]
                        : [];
                    const hasMeta = Boolean(
                      sourceIds.length || item.meta || item.badge,
                    );
                    const isInteractive = Boolean(item.href || item.onClick);

                    return (
                      <DataListRow
                        href={item.href}
                        onClick={item.onClick}
                        density="compact"
                        leading={item.leading ?? null}
                        title={
                          <span className="line-clamp-2">{item.title}</span>
                        }
                        description={
                          item.description ? (
                            <span className="line-clamp-2">
                              {item.description}
                            </span>
                          ) : null
                        }
                        meta={
                          hasMeta ? (
                            <>
                              {sourceIds.map((sourceId) => (
                                <SourceChip
                                  key={sourceId}
                                  id={sourceId}
                                  interactive={false}
                                />
                              ))}
                              {item.meta ? <span>{item.meta}</span> : null}
                              {item.badge ?? null}
                            </>
                          ) : null
                        }
                        trailing={
                          isInteractive ? (
                            <ChevronRight
                              size={16}
                              aria-hidden="true"
                              className="text-ink-subtle transition-colors duration-150 group-hover:text-ink-muted"
                            />
                          ) : null
                        }
                      />
                    );
                  }}
                />
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
