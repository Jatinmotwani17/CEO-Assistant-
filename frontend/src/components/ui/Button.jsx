import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

const VARIANTS = {
  primary:
    "border border-transparent bg-ink text-canvas hover:bg-ink/90 active:bg-ink",
  secondary:
    "border border-line-strong bg-surface text-ink hover:bg-surface-muted active:bg-surface-muted",
  ghost:
    "border border-transparent bg-transparent text-ink-muted hover:bg-surface-muted/70 hover:text-ink",
  subtle:
    "border border-accent/25 bg-transparent text-accent-strong hover:bg-accent-subtle",
  danger:
    "border border-transparent bg-critical text-white hover:bg-critical/90",
};

const SIZES = {
  sm: "h-11 gap-1.5 px-3 text-secondary lg:h-8",
  md: "h-11 gap-2 px-4 text-body lg:h-10",
};

/**
 * Shared button. Use `as={Link}` for navigation, `icon` for a leading icon.
 * All variants keep a visible focus ring through the global :focus-visible rule.
 */
export function Button({
  as: Component = "button",
  variant = "primary",
  size = "md",
  className,
  children,
  icon: Icon,
  iconRight: IconRight,
  loading = false,
  disabled = false,
  type,
  ...props
}) {
  const isNativeButton = Component === "button";
  const interactionProps = isNativeButton
    ? { type: type ?? "button", disabled: disabled || loading }
    : { "aria-disabled": disabled || loading || undefined };

  return (
    <Component
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-control font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-55 aria-disabled:pointer-events-none aria-disabled:opacity-55",
        VARIANTS[variant] ?? VARIANTS.primary,
        SIZES[size] ?? SIZES.md,
        className,
      )}
      {...interactionProps}
      {...props}
    >
      {loading ? (
        <LoaderCircle
          size={16}
          aria-hidden="true"
          className="animate-spin motion-reduce:animate-none"
        />
      ) : Icon ? (
        <Icon size={16} aria-hidden="true" />
      ) : null}
      {children}
      {IconRight && !loading ? (
        <IconRight size={16} aria-hidden="true" />
      ) : null}
    </Component>
  );
}
