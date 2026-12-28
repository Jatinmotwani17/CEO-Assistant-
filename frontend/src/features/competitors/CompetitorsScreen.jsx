"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, Radar } from "lucide-react";
import { AiBlock } from "@/components/ui/AiBlock";
import { AppShell } from "@/components/ui/AppShell";
import { CitedText } from "@/components/ui/CitedText";
import { DataList, DataListRow } from "@/components/ui/DataList";
import { DetailPanel, DetailSection } from "@/components/ui/DetailPanel";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PriorityBadge } from "@/components/ui/PriorityBadge";
import { RelatedPanel } from "@/components/ui/RelatedPanel";
import { SectionCard } from "@/components/ui/SectionCard";
import { SourceChip } from "@/components/ui/SourceChip";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { WarningNote } from "@/components/ui/WarningNote";
import {
  getCompetitors,
  getCompetitorUpdates,
} from "@/services";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/cn";

function sortNewestFirst(updates) {
  return updates
    .slice()
    .sort(
      (a, b) =>
        String(b.publishedAt).localeCompare(String(a.publishedAt)) ||
        a.update_id.localeCompare(b.update_id),
    );
}

export function CompetitorsScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 250);
    return () => window.clearTimeout(timer);
  }, []);

  const competitors = getCompetitors();
  const allUpdates = sortNewestFirst(getCompetitorUpdates());

  const competitorParam = searchParams.get("competitor") ?? "";
  const updateParam = searchParams.get("update") ?? "";

  function setParams(updates) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === undefined || value === "") {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    }
    const query = next.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }

  const selectedCompetitor = competitorParam
    ? competitors.find((item) => item.competitor_id === competitorParam) ?? null
    : null;
  const competitorUpdates = selectedCompetitor
    ? allUpdates.filter(
        (update) => update.competitor_id === selectedCompetitor.competitor_id,
      )
    : [];
  const selectedUpdate = selectedCompetitor && updateParam
    ? competitorUpdates.find((update) => update.update_id === updateParam) ?? null
    : null;

  let updateError = null;
  if (competitorParam && !selectedCompetitor) {
    updateError = {
      title: "Competitor not found",
      description: `No sample competitor profile matches "${competitorParam}".`,
      retry: () => setParams({ competitor: null, update: null }),
      retryLabel: "Back to profiles",
    };
  } else if (updateParam && !competitorParam) {
    updateError = {
      title: "Competitor not selected",
      description: "Choose a sample competitor profile before opening an update.",
      retry: () => setParams({ update: null }),
      retryLabel: "Clear update",
    };
  } else if (updateParam && selectedCompetitor && !selectedUpdate) {
    updateError = {
      title: "Update not found for this profile",
      description: `No sample update "${updateParam}" belongs to ${selectedCompetitor.name}.`,
      retry: () => setParams({ update: null }),
      retryLabel: "Show profile updates",
    };
  }

  const relatedGroups = selectedCompetitor
    ? [
        {
          key: "updates",
          label: "Sample updates",
          icon: Radar,
          items: competitorUpdates.map((update) => ({
            id: update.update_id,
            title: update.headline,
            description: `${formatDate(update.publishedAt)} · ${update.category}`,
            sourceIds: [update.update_id],
            badge: (
              <SourceChip id="Sample" type="sample" sample interactive={false} />
            ),
            href: `/competitors?competitor=${selectedCompetitor.competitor_id}&update=${update.update_id}`,
          })),
        },
      ]
    : [];
  const relatedCount = relatedGroups.reduce(
    (sum, group) => sum + group.items.length,
    0,
  );

  if (loading) {
    return (
      <AppShell
        badges={{}}
        related={({ onClose }) => (
          <RelatedPanel
            groups={[]}
            contextLabel="Competitors"
            onClose={onClose}
            emptyTitle="Nothing linked yet"
            emptyDescription="Choose a sample competitor profile to see its sample updates."
          />
        )}
        relatedCount={0}
      >
        <div className="space-y-6">
          <PageHeader
            eyebrow="CEO desk · Competitors"
            title="Competitors"
            description="Fictional sample competitor profiles and local sample updates."
          />
          <LoadingState variant="list" rows={4} label="Loading competitors" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      badges={{}}
      related={({ onClose }) => (
        <RelatedPanel
          groups={relatedGroups}
          contextLabel={
            selectedCompetitor
              ? `Sample profile · ${selectedCompetitor.shortName}`
              : "Competitors"
          }
          onClose={onClose}
          emptyTitle="Nothing linked yet"
          emptyDescription="Choose a sample competitor profile to see its sample updates."
        />
      )}
      relatedCount={relatedCount}
    >
      <div className="space-y-6 md:space-y-7">
        <PageHeader
          eyebrow="CEO desk · Competitors"
          title="Competitors"
          description="Three fictional sample profiles and five sample updates, each linked to a local sample source page. Nothing here is real market intelligence."
        />

        <WarningNote title="Fictional sample intelligence only">
          All competitor profiles, updates and analysis on this screen are
          fictional Sample data. They do not change real risks, tasks or CEO
          decisions.
        </WarningNote>

        <section aria-label="Sample competitor profiles">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-heading text-ink">Sample competitor profiles</h2>
              <p className="mt-0.5 text-secondary text-ink-muted">
                Three profiles; select one to open its sample profile detail
                and updates.
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {competitors.map((competitor) => {
              const selected =
                selectedCompetitor?.competitor_id === competitor.competitor_id;
              const count = allUpdates.filter(
                (update) => update.competitor_id === competitor.competitor_id,
              ).length;
              return (
                <button
                  key={competitor.competitor_id}
                  type="button"
                  onClick={() =>
                    setParams({
                      competitor: competitor.competitor_id,
                      update: null,
                    })
                  }
                  aria-pressed={selected}
                  className={cn(
                    "flex h-full flex-col rounded-card border p-4 text-left transition-colors duration-150 md:p-5",
                    selected
                      ? "border-accent/60 bg-surface ring-1 ring-accent/30"
                      : "border-line bg-surface hover:border-line-strong",
                  )}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium leading-4 text-ink-subtle">
                      {competitor.competitor_id}
                    </span>
                    <StatusBadge label="Sample" tone="neutral" />
                  </span>
                  <span className="mt-2 block text-subheading text-ink">
                    {competitor.name}
                  </span>
                  <span className="mt-1 block text-secondary text-ink-muted">
                    {competitor.segment}
                  </span>
                  <span className="mt-2 block text-meta text-ink-subtle">
                    {competitor.hq}
                  </span>
                  <span className="mt-3 block flex-1 text-secondary text-ink-muted">
                    {competitor.whyItMatters}
                  </span>
                  <span className="mt-3 flex flex-wrap items-center gap-1.5">
                    <SourceChip
                      id={competitor.competitor_id}
                      interactive={false}
                    />
                    <StatusBadge
                      label={`${count} sample update${count === 1 ? "" : "s"}`}
                      tone="neutral"
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {!competitorParam && !updateParam ? (
          <SectionCard
            title="Sample profile detail"
            description="Choose one of the three sample profile cards above."
          >
            <EmptyState
              compact
              icon={Radar}
              title="Select a sample competitor profile"
              description="Profile facts, sample updates and the source-backed update detail open here."
            />
          </SectionCard>
        ) : selectedCompetitor ? (
          <>
            <DetailPanel
              tone="paper"
              eyebrow="Sample competitor profile"
              title={selectedCompetitor.name}
              badges={
                <>
                  <SourceChip id="Sample" type="sample" sample interactive={false} />
                  <SourceChip
                    id={selectedCompetitor.competitor_id}
                    interactive={false}
                  />
                </>
              }
              footer="Fictional sample profile only; not real market intelligence and not linked to real risks, tasks or decisions."
            >
              <div className="grid gap-5 md:grid-cols-2">
                <DetailSection title="Profile facts (from sample source)">
                  <p className="text-body text-ink">
                    <CitedText
                      text={selectedCompetitor.whyItMatters}
                      sourceIds={[selectedCompetitor.competitor_id]}
                    />
                  </p>
                  <div className="mt-3 grid gap-2 text-secondary text-ink-muted">
                    <p>
                      <span className="font-medium text-ink">HQ:</span>{" "}
                      {selectedCompetitor.hq}
                    </p>
                    <p>
                      <span className="font-medium text-ink">Segment:</span>{" "}
                      {selectedCompetitor.segment}
                    </p>
                  </div>
                </DetailSection>
                <DetailSection title="Watch items (Sample)">
                  <ul className="space-y-2 text-secondary text-ink">
                    {(selectedCompetitor.watchItems ?? []).map((item, index) => (
                      <li key={index} className="flex gap-2">
                        <span
                          aria-hidden="true"
                          className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-subtle/70"
                        />
                        <CitedText
                          text={item}
                          sourceIds={[selectedCompetitor.competitor_id]}
                        />
                      </li>
                    ))}
                  </ul>
                </DetailSection>
              </div>
            </DetailPanel>

            <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
              <SectionCard
                title="Sample updates"
                count={competitorUpdates.length}
                description="Newest first. All updates are fictional Sample items."
                padded={false}
              >
                <DataList
                  items={competitorUpdates}
                  ariaLabel="Sample competitor updates"
                  getKey={(update) => update.update_id}
                  empty={
                    <div className="p-4">
                      <EmptyState
                        compact
                        icon={Radar}
                        title="No sample updates"
                        description="This sample profile has no updates yet."
                      />
                    </div>
                  }
                  renderItem={(update) => (
                    <DataListRow
                      onClick={() =>
                        setParams({ update: update.update_id })
                      }
                      selected={selectedUpdate?.update_id === update.update_id}
                      title={update.headline}
                      description={update.summary}
                      meta={
                        <>
                          <SourceChip
                            id="Sample"
                            type="sample"
                            sample
                            interactive={false}
                          />
                          <SourceChip
                            id={update.update_id}
                            interactive={false}
                          />
                          <span>{formatDate(update.publishedAt)}</span>
                          <span>{update.category}</span>
                        </>
                      }
                      trailing={<PriorityBadge level={update.severity} />}
                    />
                  )}
                />
              </SectionCard>

              <div className="min-w-0">
                {updateError ? (
                  <ErrorState
                    title={updateError.title}
                    description={updateError.description}
                    onRetry={updateError.retry}
                    retryLabel={updateError.retryLabel}
                  />
                ) : !updateParam ? (
                  <SectionCard
                    title="Sample update detail"
                    description="Choose a sample update from the list to see its source-backed facts and Sample AI analysis."
                  >
                    <EmptyState
                      compact
                      icon={Radar}
                      title="Select a sample update"
                      description="Facts from the sample source and Sample AI analysis are shown separately."
                    />
                  </SectionCard>
                ) : selectedUpdate ? (
                  <DetailPanel
                    eyebrow={`Sample update · ${selectedUpdate.update_id}`}
                    title={selectedUpdate.headline}
                    badges={
                      <>
                        <SourceChip
                          id="Sample"
                          type="sample"
                          sample
                          interactive={false}
                        />
                        <SourceChip
                          id={selectedUpdate.update_id}
                          interactive={false}
                        />
                        <PriorityBadge level={selectedUpdate.severity} />
                        <StatusBadge
                          label={selectedUpdate.category}
                          tone="neutral"
                        />
                      </>
                    }
                    footer="Fictional Sample update only; does not change real risks, tasks or decisions."
                  >
                    <div className="space-y-5">
                      <DetailSection title="From sample source">
                        <div className="rounded-control border border-line bg-surface-muted/40 p-4">
                          <p className="text-body text-ink">
                            {selectedUpdate.summary}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-1.5">
                            <SourceChip
                              id={selectedUpdate.update_id}
                              interactive={false}
                            />
                            <SourceChip
                              id={selectedUpdate.competitor_id}
                              interactive={false}
                            />
                            <span className="text-meta text-ink-muted">
                              Published {formatDate(selectedUpdate.publishedAt)}
                            </span>
                          </div>
                          <div className="mt-3">
                            <a
                              href={selectedUpdate.sourceHref}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-secondary font-medium text-accent-strong hover:underline"
                            >
                              <ArrowUpRight size={16} aria-hidden="true" />
                              Open sample source page (
                              {selectedUpdate.sourceHref.split("/").pop()})
                            </a>
                          </div>
                          <p className="mt-2 text-meta text-ink-muted">
                            This link opens the local sample source page under
                            public/competitor-sources/.
                          </p>
                        </div>
                      </DetailSection>

                      <DetailSection title="Sample AI analysis">
                        <AiBlock label="Sample AI analysis">
                          <p>
                            <CitedText text={selectedUpdate.implication} />
                          </p>
                          <p>
                            <CitedText text={selectedUpdate.action} />
                          </p>
                        </AiBlock>
                        <p className="text-meta text-ink-muted">
                          Fictional Sample AI analysis, kept separate from the
                          sample source facts above. It does not change real
                          risks, tasks or decisions.
                        </p>
                      </DetailSection>
                    </div>
                  </DetailPanel>
                ) : null}
              </div>
            </div>
          </>
        ) : (
          <ErrorState
            title={updateError?.title ?? "Competitor not found"}
            description={
              updateError?.description ??
              `No sample competitor profile matches "${competitorParam}".`
            }
            onRetry={
              updateError?.retry ??
              (() => setParams({ competitor: null, update: null }))
            }
            retryLabel={updateError?.retryLabel ?? "Back to profiles"}
          />
        )}
      </div>
    </AppShell>
  );
}
