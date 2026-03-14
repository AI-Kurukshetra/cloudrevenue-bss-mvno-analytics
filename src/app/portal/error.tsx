"use client";

import { useEffect } from "react";
import ErrorState from "@/components/ui/error-state";
import { toastError } from "@/lib/client/toast";

export default function PortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    toastError("The subscriber portal could not render this page.");
  }, [error]);

  return (
    <ErrorState
      title="Portal page unavailable"
      description="This portal screen hit an unexpected issue. A safe fallback is shown so the user never sees raw application errors."
      onRetry={reset}
      homeHref="/portal"
    />
  );
}
