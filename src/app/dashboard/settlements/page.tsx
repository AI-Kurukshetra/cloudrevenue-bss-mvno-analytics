"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Settlement = {
  id: string;
  carrier_name: string;
  period_start: string;
  period_end: string;
  total_amount: number;
  currency: string;
  status: string;
  settlement_lines?: { id: string; service_type: string; network_code: string; usage_count: number; amount: number }[];
};

export default function SettlementsPage() {
  const PAGE_SIZE = 10;
  const defaultForm = () => {
    const now = new Date();
    return {
      period_start: new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10),
      period_end: new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10),
      carrier_name: "Default Carrier",
    };
  };
  const [rows, setRows] = useState<Settlement[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState(defaultForm);

  async function load() {
    const res = await fetch("/api/v1/settlements");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to load settlements";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function runSettlement(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/settlements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Settlement run failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Settlement run completed successfully");
    setForm(defaultForm());
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = query === "" || row.carrier_name.toLowerCase().includes(query);
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminShell title="Interconnect Settlements">
      <form onSubmit={runSettlement} className="mb-6 grid gap-3 md:grid-cols-4">
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" type="date" value={form.period_start} onChange={(e) => setForm({ ...form, period_start: e.target.value })} />
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" type="date" value={form.period_end} onChange={(e) => setForm({ ...form, period_end: e.target.value })} />
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.carrier_name} onChange={(e) => setForm({ ...form, carrier_name: e.target.value })} />
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Run Settlement</button>
      </form>
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}

      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by carrier name"
        filters={[
          {
            value: statusFilter,
            onChange: (value) => {
              setStatusFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Statuses", value: "all" },
              { label: "Calculated", value: "calculated" },
              { label: "Approved", value: "approved" },
              { label: "Disputed", value: "disputed" },
              { label: "Paid", value: "paid" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} settlements`}
      />

      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
      <div className="space-y-4 p-4">
        {pagedRows.map((row) => (
          <div key={row.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
            <p className="text-sm text-slate-300">{row.carrier_name}</p>
            <p className="mt-1 text-xl font-semibold text-white">
              {row.total_amount} {row.currency}
            </p>
            <p className="text-sm text-slate-300">
              {row.period_start} to {row.period_end} | {row.status}
            </p>
            <div className="mt-3 grid gap-2 md:grid-cols-3">
              {(row.settlement_lines || []).map((line) => (
                <div key={line.id} className="rounded border border-white/10 p-2 text-xs text-slate-200">
                  {line.service_type} / {line.network_code}: {line.usage_count} to {line.amount}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      </ListingPanel>
    </AdminShell>
  );
}
