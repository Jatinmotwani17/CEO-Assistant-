export const APP_NAME = "Aravali CEO Assistant";

/**
 * Demo "today" is fixed. Nothing in the app reads the system clock.
 * All relative labels (today, overdue, this week) compare against this date.
 */
export const DEMO_TODAY = "2026-11-30";
export const TIMEZONE = "Asia/Kolkata";

export const COMPANY = {
  name: "Aravali Forge & Precision Ltd.",
  shortName: "Aravali",
  hq: "Baner, Pune, Maharashtra",
};

export const USER = {
  name: "Vikram Shekhawat",
  initials: "VS",
  role: "MD & CEO",
  organisation: COMPANY.name,
};

export const NAV_ITEMS = [
  {
    key: "dashboard",
    label: "Dashboard",
    href: "/",
    icon: "dashboard",
    description: "What needs attention today",
  },
  {
    key: "mail",
    label: "Mail",
    href: "/mail",
    icon: "mail",
    badgeKey: "mail",
    description: "CEO decisions and priority threads",
  },
  {
    key: "calendar",
    label: "Calendar",
    href: "/calendar",
    icon: "calendar",
    description: "Agenda, week view and briefings",
  },
  {
    key: "tasks",
    label: "Tasks",
    href: "/tasks",
    icon: "tasks",
    badgeKey: "tasks",
    description: "Commitments, owners and blockers",
  },
  {
    key: "competitors",
    label: "Competitors",
    href: "/competitors",
    icon: "competitors",
    description: "Profiles and sample market updates",
  },
];

export const PAGE_META = {
  "/": { title: "Dashboard", section: "Overview" },
  "/mail": { title: "Mail", section: "Mail" },
  "/calendar": { title: "Calendar & Meetings", section: "Calendar" },
  "/tasks": { title: "Tasks & Commitments", section: "Tasks" },
  "/competitors": { title: "Competitors", section: "Competitors" },
};

export function getPageMeta(pathname = "/") {
  if (PAGE_META[pathname]) return PAGE_META[pathname];
  const match = Object.keys(PAGE_META).find(
    (key) => key !== "/" && pathname.startsWith(key),
  );
  return match ? PAGE_META[match] : PAGE_META["/"];
}

export const PRIORITY_LEVELS = ["critical", "high", "medium", "low"];

export const PRIORITY_LABELS = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const TASK_STATUS_LABELS = {
  not_started: "Not started",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
};

export const REPLY_STATUS_LABELS = {
  draft: "Draft",
  "approved-demo": "Approved in demo",
};

export const DEFAULT_TOAST_DURATION = 4500;

export const RELATED_GROUP_ORDER = [
  "mail",
  "calendar",
  "tasks",
  "competitors",
  "chats",
  "plant",
];
