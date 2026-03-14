"use client";

import { useEffect } from "react";
import ErrorState from "@/components/ui/error-state";
import { toastError } from "@/lib/client/toast";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    toastError("The application hit an unexpected error.");
  }, [error]);

  return (
    <ErrorState
      title="Something went wrong"
      description="The application ran into an unexpected problem. The page has been safely stopped so no raw crash output is shown."
      onRetry={reset}
    />
  );
}
