import { Suspense } from "react";
import { LoadingState } from "@/components/ui/LoadingState";
import { CalendarScreen } from "@/features/calendar/CalendarScreen";

export const metadata = {
  title: "Calendar & Meetings",
};

export default function CalendarPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingState variant="list" rows={5} label="Loading calendar" />
        </div>
      }
    >
      <CalendarScreen />
    </Suspense>
  );
}
