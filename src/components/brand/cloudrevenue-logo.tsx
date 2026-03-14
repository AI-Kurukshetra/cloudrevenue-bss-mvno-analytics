import type { SVGProps } from "react";

function CloudRevenueMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="cloudrevenue-mark-gradient" x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="52%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="52" height="52" rx="18" fill="url(#cloudrevenue-mark-gradient)" fillOpacity="0.14" stroke="url(#cloudrevenue-mark-gradient)" strokeOpacity="0.55" />
      <path
        d="M21 23.5h14.5c7.4 0 13.5 6 13.5 13.5S42.9 50.5 35.5 50.5H24.5C17.6 50.5 12 44.9 12 38s5.6-12.5 12.5-12.5c1.3-5.7 6.4-10 12.5-10 5.5 0 10.4 3.5 12.1 8.7"
        stroke="url(#cloudrevenue-mark-gradient)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M24 35.5h13.5" stroke="#dbeafe" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M24 42h8.5" stroke="#dbeafe" strokeWidth="3.6" strokeLinecap="round" />
    </svg>
  );
}

export default function CloudRevenueLogo({
  subtitle = "MVNO Control Center",
  compact = false,
  className = "",
}: {
  subtitle?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/15 bg-cyan-400/[0.07] shadow-[0_14px_32px_rgba(8,15,33,0.35)]">
        <div className="absolute inset-0 rounded-2xl bg-[radial-gradient(circle_at_30%_25%,rgba(103,232,249,0.16),transparent_52%)]" />
        <CloudRevenueMark className="relative h-9 w-9" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-[10px] uppercase tracking-[0.38em] text-cyan-300/80">CloudRevenue BSS</p>
        <p className={`truncate font-semibold text-slate-50 ${compact ? "text-sm" : "text-xl sm:text-2xl"}`}>{subtitle}</p>
      </div>
    </div>
  );
}
