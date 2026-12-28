"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";
import { cn } from "@/lib/cn";

const VARIANTS = {
  center:
    "inset-0 m-auto max-h-[min(88dvh,760px)] w-[calc(100%-2rem)] max-w-lg rounded-panel shadow-raised",
  "drawer-right":
    "inset-y-0 left-auto right-0 top-0 h-dvh max-h-dvh w-[min(100vw,380px)] max-w-none rounded-none border-y-0 border-r-0 shadow-raised",
  "drawer-left":
    "inset-y-0 left-0 right-auto top-0 h-dvh max-h-dvh w-[min(86vw,272px)] max-w-none rounded-none border-y-0 border-l-0 shadow-raised",
  "drawer-calendar":
    "inset-y-0 left-auto right-0 top-0 h-dvh max-h-dvh w-full max-w-none rounded-none border-y-0 border-r-0 shadow-raised sm:w-[min(100vw,440px)]",
  "drawer-tasks":
    "inset-y-0 left-auto right-0 top-0 h-dvh max-h-dvh w-full max-w-none rounded-none border-y-0 border-r-0 shadow-raised sm:w-[min(100vw,460px)]",
};

/**
 * Accessible modal built on the native <dialog> element (focus trap,
 * top-layer stacking and Escape handling come from the browser).
 *
 * Variants: "center" dialog, "drawer-right" related slide-over,
 * "drawer-left" mobile navigation. Controlled by `open` + `onClose`.
 * Clicking the backdrop or pressing Escape calls `onClose`.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  ariaLabel,
  variant = "center",
  showHeader = true,
  children,
  footer,
  className,
  bodyClassName,
}) {
  const dialogRef = useRef(null);
  const closingProgrammatically = useRef(false);
  const titleId = useId();
  const hasHeader = showHeader && Boolean(title);

  useEffect(() => {
    const element = dialogRef.current;
    if (!element) return;

    if (open && !element.open) {
      element.showModal();
    } else if (!open && element.open) {
      closingProgrammatically.current = true;
      element.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  function handleNativeClose() {
    if (closingProgrammatically.current) {
      closingProgrammatically.current = false;
      return;
    }
    onClose?.();
  }

  function handleBackdropClick(event) {
    if (event.target === event.currentTarget) {
      onClose?.();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={handleNativeClose}
      onClick={handleBackdropClick}
      aria-label={
        hasHeader ? undefined : (ariaLabel ?? title ?? "Dialog")
      }
      aria-labelledby={hasHeader ? titleId : undefined}
      className={cn(
        "fixed m-0 overflow-hidden border border-line bg-surface p-0 text-ink open:flex open:flex-col",
        VARIANTS[variant] ?? VARIANTS.center,
        className,
      )}
    >
      {hasHeader ? (
        <header className="flex flex-none items-start justify-between gap-3 border-b border-line px-4 py-3.5 md:px-5">
          <div className="min-w-0 pt-0.5">
            <h2 id={titleId} className="text-heading text-ink">
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 text-secondary text-ink-muted">
                {description}
              </p>
            ) : null}
          </div>
          <IconButton
            icon={X}
            label="Close dialog"
            variant="ghost"
            onClick={() => onClose?.()}
          />
        </header>
      ) : null}

      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto",
          bodyClassName,
        )}
      >
        {children}
      </div>

      {footer ? (
        <footer className="flex flex-none flex-wrap items-center justify-end gap-2 border-t border-line bg-canvas/60 px-4 py-3 md:px-5">
          {footer}
        </footer>
      ) : null}
    </dialog>
  );
}
