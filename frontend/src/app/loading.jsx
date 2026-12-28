import { LoadingState } from "@/components/ui/LoadingState";

export default function Loading() {
  return (
    <div className="min-h-screen bg-canvas px-4 py-6 md:px-8">
      <div className="mx-auto w-full max-w-[1100px]">
        <LoadingState variant="page" label="Loading workspace" />
      </div>
    </div>
  );
}
