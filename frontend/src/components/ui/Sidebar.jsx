"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  LayoutDashboard,
  ListChecks,
  Mail,
  Radar,
  X,
} from "lucide-react";
import { IconButton } from "./IconButton";
import { useWorkspace } from "@/features/workspace/WorkspaceProvider";
import { NAV_ITEMS, USER } from "@/lib/constants";
import { formatDemoToday } from "@/lib/dates";
import { cn } from "@/lib/cn";

const ICONS = {
  dashboard: LayoutDashboard,
  mail: Mail,
  calendar: CalendarDays,
  tasks: ListChecks,
  competitors: Radar,
};

function isActivePath(pathname, href) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Graphite left navigation. Used in the desktop shell (lg+) and inside the
 * mobile navigation drawer. Badge counts are supplied by the shell from data
 * selectors and render as quiet mono figures when greater than zero.
 */
export function Sidebar({ badges = {}, onNavigate, onClose, className }) {
  const pathname = usePathname() || "/";
  const { logout } = useWorkspace();
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    const ok = await logout();
    if (!ok) setSigningOut(false);
  }

  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col bg-sidebar text-sidebar-ink",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2 px-5 pb-5 pt-5">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex min-w-0 flex-col gap-0.5 rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
        >
          <span className="text-[17px] font-semibold leading-6 text-white">
            Aravali
          </span>
          <span className="font-mono text-[11px] leading-4 text-sidebar-muted">
            CEO Assistant
          </span>
        </Link>

        {onClose ? (
          <IconButton
            icon={X}
            label="Close navigation"
            variant="sidebar"
            onClick={onClose}
          />
        ) : null}
      </div>

      <nav
        aria-label="Primary"
        className="min-h-0 flex-1 overflow-y-auto px-3 pb-4"
      >
        <p className="px-3 pb-2 pt-1 font-mono text-[11px] leading-4 text-sidebar-muted">
          Workspace
        </p>
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard;
            const active = isActivePath(pathname, item.href);
            const rawCount = item.badgeKey
              ? Number(badges?.[item.badgeKey] ?? 0)
              : 0;
            const count =
              Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0;
            const showBadge = count > 0;

            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex h-11 items-center gap-3 rounded-control px-3 text-body font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar lg:h-9",
                    active
                      ? "bg-white/[0.06] text-white"
                      : "text-sidebar-muted hover:bg-white/[0.04] hover:text-sidebar-ink",
                  )}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 bg-accent-bright"
                    />
                  ) : null}
                  <Icon
                    size={18}
                    aria-hidden="true"
                    className={cn(
                      "shrink-0",
                      active
                        ? "text-sidebar-ink"
                        : "text-sidebar-muted group-hover:text-sidebar-ink",
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                  {showBadge ? (
                    <>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "ml-auto font-mono text-[11px] leading-4 tabular-nums",
                          active ? "text-sidebar-ink" : "text-sidebar-muted",
                        )}
                      >
                        {count}
                      </span>
                      <span className="sr-only">
                        {count === 1
                          ? "1 item needs attention"
                          : `${count} items need attention`}
                      </span>
                    </>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-white/10 p-4">
        <p className="text-meta font-medium text-sidebar-ink">
          Demo workspace
        </p>
        <p className="mt-1 font-mono text-[11px] leading-4 text-sidebar-muted">
          {formatDemoToday({ weekday: true, year: true })}
        </p>
        <p className="mt-0.5 text-meta text-sidebar-muted">
          Sample data only. Nothing is sent.
        </p>

        <div className="mt-4 flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 font-mono text-[11px] font-medium text-sidebar-ink"
          >
            {USER.initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-secondary font-medium text-white">
              {USER.name}
            </p>
            <p className="truncate text-meta text-sidebar-muted">{USER.role}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-control border border-white/10 px-3 text-meta font-medium text-sidebar-muted transition-colors duration-150 hover:bg-white/[0.04] hover:text-sidebar-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar disabled:opacity-55 lg:h-9"
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </div>
  );
}
