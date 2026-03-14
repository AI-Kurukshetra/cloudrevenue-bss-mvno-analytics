"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type TaxRule = {
  id: string;
  service_type: string;
  country_code: string;
  tax_name: string;
  tax_rate_percent: number;
  status: string;
};

export default function TaxPage() {
  const PAGE_SIZE = 12;
  const defaultForm = () => ({
    service_type: "voice",
    country_code: "US",
    tax_name: "Federal Tax",
    tax_rate_percent: 8.5,
    status: "active",
  });
  const [rows, setRows] = useState<TaxRule[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [form, setForm] = useState(defaultForm);

  async function load() {
    const res = await fetch("/api/v1/tax/rules");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to load tax rules";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function saveRule(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/tax/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, tax_rate_percent: Number(form.tax_rate_percent) }),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Save failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Tax rule saved successfully");
    setForm(defaultForm());
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.tax_name.toLowerCase().includes(query) ||
      row.country_code.toLowerCase().includes(query);
    const matchesService = serviceFilter === "all" || row.service_type === serviceFilter;
    return matchesSearch && matchesService;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emptyRows = Math.max(0, PAGE_SIZE - pagedRows.length);

  return (
    <AdminShell title="Tax & Regulatory Rules">
      <div className="flex min-h-[calc(100vh-220px)] flex-col gap-5">
      <form onSubmit={saveRule} className="mb-6 grid gap-3 md:grid-cols-5">
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.service_type} onChange={(e) => setForm({ ...form, service_type: e.target.value })}>
          <option value="voice">Voice</option>
          <option value="sms">SMS</option>
          <option value="data">Data</option>
        </select>
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.country_code} onChange={(e) => setForm({ ...form, country_code: e.target.value })} />
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.tax_name} onChange={(e) => setForm({ ...form, tax_name: e.target.value })} />
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" type="number" step="0.01" value={form.tax_rate_percent} onChange={(e) => setForm({ ...form, tax_rate_percent: Number(e.target.value) })} />
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Save Rule</button>
      </form>
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by tax name or country"
        filters={[
          {
            value: serviceFilter,
            onChange: (value) => {
              setServiceFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Services", value: "all" },
              { label: "Voice", value: "voice" },
              { label: "SMS", value: "sms" },
              { label: "Data", value: "data" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} tax rules`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
        <div className="overflow-x-auto">
        <table className="listing-table">
          <thead className="text-left text-slate-300">
            <tr>
              <th className="px-3 py-2">Service</th>
              <th className="px-3 py-2">Country</th>
              <th className="px-3 py-2">Tax</th>
              <th className="px-3 py-2">Rate %</th>
              <th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((r) => (
              <tr key={r.id} className="text-slate-100">
                <td className="px-3 py-2">{r.service_type}</td>
                <td className="px-3 py-2">{r.country_code}</td>
                <td className="px-3 py-2">{r.tax_name}</td>
                <td className="px-3 py-2">{r.tax_rate_percent}</td>
                <td className="px-3 py-2">{r.status}</td>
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
