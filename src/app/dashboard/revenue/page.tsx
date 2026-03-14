"use client";
import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Entry = { id: string; recognition_date: string; recognized_amount: number; currency: string; status: string; invoices?: { invoice_number: string } };

export default function RevenuePage() {
  const PAGE_SIZE = 12;
  const [rows, setRows] = useState<Entry[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  async function load() {
    const res = await fetch("/api/v1/revenue/recognition");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to load revenue recognition";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }
  useEffect(() => { load(); }, []);

  async function runRecognition() {
    setError(null);
    const res = await fetch("/api/v1/revenue/recognition/run", { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Recognition failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Revenue recognition completed successfully");
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      (row.invoices?.invoice_number || "").toLowerCase().includes(query);
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emptyRows = Math.max(0, PAGE_SIZE - pagedRows.length);

  return (
    <AdminShell title="Revenue Recognition & Reporting">
      <div className="flex min-h-[calc(100vh-220px)] flex-col gap-5">
      <button type="button" onClick={runRecognition} className="mb-5 rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Run Recognition</button>
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by invoice number"
        filters={[
          {
            value: statusFilter,
            onChange: (value) => {
              setStatusFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Statuses", value: "all" },
              { label: "Recognized", value: "recognized" },
              { label: "Deferred", value: "deferred" },
              { label: "Reversed", value: "reversed" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} entries`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
        <div className="overflow-x-auto">
        <table className="listing-table">
          <thead className="text-left text-slate-300">
            <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Invoice</th><th className="px-3 py-2">Amount</th><th className="px-3 py-2">Status</th></tr>
          </thead>
          <tbody>
            {pagedRows.map((r)=>(
              <tr key={r.id} className="text-slate-100">
                <td className="px-3 py-2">{r.recognition_date}</td>
                <td className="px-3 py-2">{r.invoices?.invoice_number || "-"}</td>
                <td className="px-3 py-2">{r.recognized_amount} {r.currency}</td>
                <td className="px-3 py-2">{r.status}</td>
              </tr>
            ))}
            {Array.from({ length: emptyRows }).map((_, index) => (
              <tr key={`empty-${index}`} className="table-empty-row">
                <td colSpan={4}>.</td>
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
