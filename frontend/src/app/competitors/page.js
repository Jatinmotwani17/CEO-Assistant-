import { Suspense } from "react";
import { LoadingState } from "@/components/ui/LoadingState";
import { CompetitorsScreen } from "@/features/competitors/CompetitorsScreen";

export const metadata = {
  title: "Competitors",
};

export default function CompetitorsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingState variant="list" rows={4} label="Loading competitors" />
        </div>
      }
    >
      <CompetitorsScreen />
    </Suspense>
  );
}
