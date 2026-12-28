"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { IconButton } from "./IconButton";
import { DEFAULT_TOAST_DURATION } from "@/lib/constants";
import { cn } from "@/lib/cn";

const ToastContext = createContext(null);

const TONES = {
  info: { icon: Info, tone: "text-accent" },
  success: { icon: CircleCheck, tone: "text-low" },
  warning: { icon: TriangleAlert, tone: "text-medium" },
  error: { icon: CircleAlert, tone: "text-critical" },
};

/**
 * App-wide toast region (mounted once in the root layout).
 * Call useToast().toast({ title, description, tone }) after a browser-memory
 * action such as approving a draft reply or copying text.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((input) => {
    const options =
      typeof input === "string" ? { title: input } : (input ?? {});
    idRef.current += 1;
    const id = idRef.current;
    const next = {
      id,
      title: options.title ?? "Done",
      description: options.description,
      tone: options.tone ?? "info",
      duration: options.duration ?? DEFAULT_TOAST_DURATION,
    };
    setToasts((current) => [...current.slice(-2), next]);
    return id;
  }, []);

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col items-end gap-2 sm:bottom-6 sm:left-auto sm:right-6"
      >
        {toasts.map((item) => (
          <ToastItem key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider.");
  }
  return context;
}

function ToastItem({ item, onDismiss }) {
  useEffect(() => {
    if (!item.duration) return undefined;
    const timer = window.setTimeout(() => onDismiss(item.id), item.duration);
    return () => window.clearTimeout(timer);
  }, [item.duration, item.id, onDismiss]);

  const tone = TONES[item.tone] ?? TONES.info;
  const Icon = tone.icon;

  return (
    <div
      role="status"
      className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-card border border-line bg-surface p-4 shadow-raised"
    >
      <Icon
        size={16}
        aria-hidden="true"
        className={cn("mt-0.5 shrink-0", tone.tone)}
      />
      <div className="min-w-0 flex-1">
        <p className="text-body font-medium text-ink">{item.title}</p>
        {item.description ? (
          <p className="mt-0.5 text-secondary text-ink-muted">
            {item.description}
          </p>
        ) : null}
      </div>
      <IconButton
        icon={X}
        label="Dismiss notification"
        variant="ghost"
        size="sm"
        onClick={() => onDismiss(item.id)}
        className="-mr-1 -mt-1"
      />
    </div>
  );
}
