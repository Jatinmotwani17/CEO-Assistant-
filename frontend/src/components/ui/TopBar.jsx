"use client";

import { usePathname } from "next/navigation";
import { Menu, PanelRight, Search } from "lucide-react";
import { IconButton } from "./IconButton";
import { getPageMeta } from "@/lib/constants";
import { formatDemoToday } from "@/lib/dates";

/**
 * Sticky top bar. Derives the page label from the pathname (rendered as a <p>,
 * because PageHeader owns the single <h1>). Includes the demo date, search
 * trigger and the Related button shown below the wide breakpoint.
 */
export function TopBar({
  onOpenNav,
  onOpenSearch,
  onOpenRelated,
  showRelated = false,
  relatedCount,
}) {
  const pathname = usePathname() || "/";
  const meta = getPageMeta(pathname);
  const numericCount = Number(relatedCount);
  const showCount =
    showRelated && Number.isFinite(numericCount) && numericCount > 0;

  return (
    <div className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur">
      <div className="flex h-14 items-center gap-2 px-4 md:h-16 md:gap-3 md:px-6 xl:px-8">
        <IconButton
          icon={Menu}
          label="Open navigation"
          variant="ghost"
          onClick={onOpenNav}
          className="lg:hidden"
        />

        <div className="min-w-0 flex-1">
          <p className="hidden font-mono text-[11px] leading-4 text-ink-subtle lg:block">
            {meta.section}
          </p>
          <p className="truncate text-subheading text-ink md:text-heading">
            {meta.title}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search everything"
            className="hidden h-9 w-48 items-center gap-2 rounded-control border border-line bg-transparent px-3 text-secondary text-ink-muted transition-colors duration-150 hover:border-line-strong hover:text-ink xl:inline-flex"
          >
            <Search size={16} aria-hidden="true" className="shrink-0" />
            <span className="flex-1 truncate text-left">Search</span>
            <kbd className="rounded-chip border border-line px-1.5 py-0.5 font-mono text-[10px] font-medium leading-4 text-ink-subtle">
              Ctrl K
            </kbd>
          </button>

          <IconButton
            icon={Search}
            label="Search everything"
            variant="ghost"
            onClick={onOpenSearch}
            className="xl:hidden"
          />

          <span className="hidden whitespace-nowrap font-mono text-[11px] leading-4 text-ink-muted md:inline">
            {formatDemoToday()}
          </span>

          {showRelated ? (
            <button
              type="button"
              onClick={onOpenRelated}
              className="inline-flex h-11 items-center gap-1.5 rounded-control border border-line bg-transparent px-2.5 text-secondary font-medium text-ink-muted transition-colors duration-150 hover:border-line-strong hover:bg-surface-muted/60 hover:text-ink wide:hidden lg:h-10"
            >
              <PanelRight size={16} aria-hidden="true" className="shrink-0" />
              {/* Kept in the accessibility tree on mobile; visible from sm up. */}
              <span className="sr-only sm:not-sr-only">Related</span>
              {showCount ? (
                <span className="font-mono text-[11px] leading-4 text-ink-subtle tabular-nums">
                  {numericCount}
                </span>
              ) : null}
              <span className="sr-only">
                {showCount
                  ? `linked ${numericCount === 1 ? "item" : "items"} — open related panel`
                  : "items — open related panel"}
              </span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line/70 px-4 py-1.5 md:hidden">
        <span className="font-mono text-[11px] leading-4 text-ink-muted">
          {formatDemoToday()}
        </span>
        <span className="font-mono text-[10px] leading-4 text-ink-subtle">
          Demo
        </span>
      </div>
    </div>
  );
}
