"use client";

import { ErrorState } from "@/components/ui/ErrorState";

export default function GlobalError({ reset }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-lg">
        <ErrorState
          title="This view could not be displayed"
          description="An unexpected error stopped the render. Retry, or reload the page to return to seeded demo data."
          onRetry={reset}
        />
      </div>
    </div>
  );
}
