"use client";

import { useEffect } from "react";
import ErrorState from "@/components/ui/error-state";
import { toastError } from "@/lib/client/toast";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    toastError("The dashboard could not render this page.");
  }, [error]);

  return (
    <ErrorState
      title="Dashboard page unavailable"
      description="This module hit a rendering error. The screen has been replaced with a safe fallback instead of showing framework crash details."
      onRetry={reset}
      homeHref="/dashboard"
    />
  );
}
