"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Invoice = {
  id: string;
  invoice_number: string;
  status: string;
  total_due: number;
  currency: string;
  due_date: string;
  accounts?: { account_number: string };
};

export default function InvoicesPage() {
  const PAGE_SIZE = 12;
  const [rows, setRows] = useState<Invoice[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  async function load() {
    const res = await fetch("/api/v1/invoices");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to load invoices";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function runRating() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/rating/run", { method: "POST" });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      const message = json.error || "Rating failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Rating completed successfully");
    await load();
  }

  async function runBilling() {
    setBusy(true);
    setError(null);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
    const res = await fetch("/api/v1/billing/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ period_start: start, period_end: end, due_days: 10 }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      const message = json.error || "Billing failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Billing run completed successfully");
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.invoice_number.toLowerCase().includes(query) ||
      (row.accounts?.account_number || "").toLowerCase().includes(query);
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emptyRows = Math.max(0, PAGE_SIZE - pagedRows.length);

  return (
    <AdminShell title="Billing & Invoices">
      <div className="flex min-h-[calc(100vh-220px)] flex-col gap-5">
      <div className="mb-5 flex flex-wrap gap-3">
        <button
          onClick={runRating}
          disabled={busy}
          className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
        >
          Run Rating
        </button>
        <button
          onClick={runBilling}
          disabled={busy}
          className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
        >
          Run Billing
        </button>
      </div>

      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}

      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by invoice number or account"
        filters={[
          {
            value: statusFilter,
            onChange: (value) => {
              setStatusFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Statuses", value: "all" },
              { label: "Issued", value: "issued" },
              { label: "Paid", value: "paid" },
              { label: "Partial", value: "partial" },
              { label: "Overdue", value: "overdue" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} invoices`}
      />

      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
        <div className="overflow-x-auto">
        <table className="listing-table">
          <thead className="text-left text-slate-300">
            <tr>
              <th className="px-3 py-2">Invoice #</th>
              <th className="px-3 py-2">Account</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Total</th>
              <th className="px-3 py-2">Due Date</th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row) => (
              <tr key={row.id} className="text-slate-100">
                <td className="px-3 py-2">{row.invoice_number}</td>
                <td className="px-3 py-2">{row.accounts?.account_number || "-"}</td>
                <td className="px-3 py-2">{row.status}</td>
                <td className="px-3 py-2">
                  {row.total_due} {row.currency}
                </td>
                <td className="px-3 py-2">{row.due_date}</td>
              </tr>
            ))}
            {Array.from({ length: emptyRows }).map((_, index) => (
              <tr key={`empty-${index}`} className="table-empty-row">
                <td colSpan={5}>.</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </ListingPanel>
      </div>
    </AdminShell>
  );
}
