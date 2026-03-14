"use client";

type Props = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
};

export default function PaginationControls({ page, totalPages, onPageChange }: Props) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between gap-3">
      <button
        onClick={() => onPageChange(Math.max(1, page - 1))}
        disabled={page <= 1}
        className="rounded-lg border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white transition hover:bg-slate-800 disabled:opacity-40"
      >
        Prev
      </button>
      <p className="text-sm text-slate-400">
        Page {page} of {totalPages}
      </p>
      <button
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        disabled={page >= totalPages}
        className="rounded-lg border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white transition hover:bg-slate-800 disabled:opacity-40"
      >
        Next
      </button>
    </div>
  );
}
