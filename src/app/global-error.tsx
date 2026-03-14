"use client";

import ErrorState from "@/components/ui/error-state";

export default function GlobalError() {
  return (
    <html lang="en">
      <body>
        <ErrorState
          title="Application unavailable"
          description="CloudRevenue could not render this screen. Refresh the page or return to the dashboard."
        />
      </body>
    </html>
  );
}
