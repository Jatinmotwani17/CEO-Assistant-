import { cn } from "@/lib/cn";

const VARIANTS = {
  ghost: "text-ink-muted hover:bg-surface-muted hover:text-ink",
  secondary:
    "border border-line bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink",
  sidebar:
    "text-sidebar-muted hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar",
};

const SIZES = {
  sm: "size-8",
  md: "size-11 lg:size-10",
};

/**
 * Square icon-only control. `label` is required: it becomes both the
 * accessible name and the hover tooltip. The icon itself is decorative.
 */
export function IconButton({
  icon: Icon,
  label,
  variant = "ghost",
  size = "md",
  className,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-control transition-colors duration-150 disabled:pointer-events-none disabled:opacity-55",
        VARIANTS[variant] ?? VARIANTS.ghost,
        SIZES[size] ?? SIZES.md,
        className,
      )}
      {...props}
    >
      <Icon size={size === "sm" ? 16 : 18} aria-hidden="true" />
    </button>
  );
}
