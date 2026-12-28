import { Suspense } from "react";
import { LoadingState } from "@/components/ui/LoadingState";
import { TasksScreen } from "@/features/tasks/TasksScreen";

export const metadata = {
  title: "Tasks & Commitments",
};

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingState variant="list" rows={6} label="Loading tasks" />
        </div>
      }
    >
      <TasksScreen />
    </Suspense>
  );
}
