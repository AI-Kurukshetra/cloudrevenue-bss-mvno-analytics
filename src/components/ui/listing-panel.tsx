"use client";

export default function ListingPanel({
  children,
  footer,
  className = "",
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-h-[520px] min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-900 bg-slate-950/35 ${className}`}>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
      {footer ? <div className="border-t border-white/8 px-4 py-4">{footer}</div> : null}
    </div>
  );
}
