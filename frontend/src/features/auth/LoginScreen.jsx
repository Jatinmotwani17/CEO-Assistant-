"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { loginWithPassword } from "@/services";
import { USER } from "@/lib/constants";

export function LoginScreen({ expired = false }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await loginWithPassword(email.trim(), password);
      const next = new URLSearchParams(window.location.search).get("next");
      const target =
        next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
      router.replace(target);
    } catch (err) {
      setError(
        err.status === 401
          ? "Invalid email or password."
          : err.message || "Could not sign in. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-canvas px-4 py-10 text-ink">
      <div className="mx-auto flex w-full max-w-md flex-col justify-center">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-control bg-sidebar font-mono text-[11px] font-medium text-sidebar-ink">
            {USER.initials}
          </span>
          <div>
            <p className="text-subheading font-medium text-ink">Aravali</p>
            <p className="font-mono text-[11px] leading-4 text-ink-subtle">
              CEO Assistant
            </p>
          </div>
        </div>

        <section className="mt-6 rounded-panel border border-line bg-surface p-6 shadow-card md:p-7">
          <p className="flex items-center gap-2 font-mono text-[11px] leading-4 text-ink-subtle">
            <span className="datum-mark" aria-hidden="true" />
            <span>CEO desk · Sign in</span>
          </p>
          <h1 className="mt-2 text-title-sm text-ink">Sign in to your desk</h1>
          <p className="mt-1.5 text-secondary text-ink-muted">
            One CEO account. Credentials are configured in the backend environment.
          </p>

          {expired ? (
            <p
              role="status"
              className="mt-4 rounded-control border border-medium-line bg-medium-bg px-3 py-2 text-meta text-ink"
            >
              Your session expired. Sign in again to continue.
            </p>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-control border border-critical-line bg-critical-bg px-3 py-2 text-meta text-ink"
            >
              <CircleAlert size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-critical" />
              <span>{error}</span>
            </p>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="text-meta font-medium text-ink-muted"
              >
                Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="vikram.shekhawat@aravaliforge.example"
                className="mt-1.5 h-11 w-full rounded-control border border-line bg-surface px-3 text-body text-ink transition-colors duration-150 placeholder:text-ink-subtle/70 focus:border-accent"
              />
            </div>
            <div>
              <label
                htmlFor="login-password"
                className="text-meta font-medium text-ink-muted"
              >
                Password
              </label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 h-11 w-full rounded-control border border-line bg-surface px-3 text-body text-ink transition-colors duration-150 focus:border-accent"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-control border border-transparent bg-ink px-4 text-body font-medium text-canvas transition-colors duration-150 hover:bg-ink/90 disabled:pointer-events-none disabled:opacity-55"
            >
              {submitting ? (
                <LoaderCircle
                  size={16}
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : null}
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </section>

        <p className="mt-4 text-center text-meta text-ink-subtle">
          Sample data only. Demo date fixed at 30 Nov 2026 IST.
        </p>
      </div>
    </main>
  );
}
