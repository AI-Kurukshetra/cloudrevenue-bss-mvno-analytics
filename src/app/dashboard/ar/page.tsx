"use client";
import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Case = { id: string; stage: number; amount_due: number; status: string; notes: string | null; accounts?: { account_number: string }; invoices?: { invoice_number: string } };

export default function ArPage() {
  const PAGE_SIZE = 10;
  const [rows, setRows] = useState<Case[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  async function load() {
    const res = await fetch("/api/v1/ar/dunning");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed dunning";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }
  useEffect(() => { load(); }, []);

  async function runDunning() {
    setError(null);
    const res = await fetch("/api/v1/ar/dunning", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ run: true }) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Dunning run failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Dunning run completed successfully");
    await load();
  }

  async function nextStage(c: Case) {
    setError(null);
    const res = await fetch("/api/v1/ar/dunning", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ case_id: c.id, stage: Math.min(5, c.stage + 1), status: "in_progress" }) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Update failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Dunning case updated");
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      (row.accounts?.account_number || "").toLowerCase().includes(query) ||
      (row.invoices?.invoice_number || "").toLowerCase().includes(query) ||
      (row.notes || "").toLowerCase().includes(query);
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminShell title="Accounts Receivable & Dunning">
      <button type="button" onClick={runDunning} className="mb-5 rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Run Dunning</button>
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by account, invoice, or notes"
        filters={[
          {
            value: statusFilter,
            onChange: (value) => {
              setStatusFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Statuses", value: "all" },
              { label: "Open", value: "open" },
              { label: "In Progress", value: "in_progress" },
              { label: "Resolved", value: "resolved" },
              { label: "Writeoff", value: "writeoff" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} dunning cases`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
      <div className="space-y-3 p-4">
        {pagedRows.map((r)=>(
          <div key={r.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
            <p className="text-white">{r.accounts?.account_number} | {r.invoices?.invoice_number || "-"}</p>
            <p className="text-sm text-slate-300">Stage {r.stage} | Due {r.amount_due} | {r.status}</p>
            <button type="button" onClick={() => nextStage(r)} className="mt-2 rounded bg-amber-400 px-3 py-1 text-xs font-medium text-slate-950">Advance Stage</button>
          </div>
        ))}
      </div>
      </ListingPanel>
    </AdminShell>
  );
}
