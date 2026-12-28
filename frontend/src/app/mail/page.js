import { Suspense } from "react";
import { LoadingState } from "@/components/ui/LoadingState";
import { MailScreen } from "@/features/mail/MailScreen";

export const metadata = {
  title: "Mail",
};

export default function MailPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingState variant="list" rows={6} label="Loading mail" />
        </div>
      }
    >
      <MailScreen />
    </Suspense>
  );
}
