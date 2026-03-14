"use client";

import Link from "next/link";

export default function ErrorState({
  title,
  description,
  retryLabel = "Try again",
  onRetry,
  homeHref = "/dashboard",
}: {
  title: string;
  description: string;
  retryLabel?: string;
  onRetry?: () => void;
  homeHref?: string;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.18),transparent_28%),linear-gradient(180deg,#07101f,#0a1327_58%,#08101d)] px-6 py-10">
      <div className="w-full max-w-2xl rounded-[30px] border border-cyan-500/10 bg-[linear-gradient(180deg,rgba(12,19,39,0.96),rgba(7,13,28,0.98))] p-8 shadow-[0_40px_120px_rgba(0,0,0,0.45)]">
        <p className="text-[11px] uppercase tracking-[0.34em] text-cyan-300/75">CloudRevenue BSS</p>
        <h1 className="mt-4 text-3xl font-semibold text-white">{title}</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">{description}</p>

        <div className="mt-8 flex flex-wrap gap-3">
          {onRetry ? (
            <button
              onClick={onRetry}
              className="rounded-xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
            >
              {retryLabel}
            </button>
          ) : null}
          <Link
            href={homeHref}
            className="rounded-xl border border-white/10 bg-white/[0.03] px-5 py-3 text-sm font-medium text-slate-100 transition hover:border-cyan-400/20 hover:bg-cyan-400/[0.06]"
          >
            Go to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
