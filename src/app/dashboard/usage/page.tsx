"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Cdr = {
  id: string;
  source: string;
  source_record_id: string;
  msisdn: string;
  service_type: string;
  event_time: string;
  usage_records?: { quantity: number; unit_type: string; rated_status: string }[];
};

export default function UsagePage() {
  const PAGE_SIZE = 12;
  const defaultForm = () => ({
    source: "manual",
    source_record_id: `CDR-${Date.now()}`,
    msisdn: "",
    service_type: "voice",
    event_time: new Date().toISOString(),
    duration_seconds: 60,
    usage_units: 0,
    destination: "",
    network_code: "",
  });
  const [rows, setRows] = useState<Cdr[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [form, setForm] = useState(defaultForm);

  async function load() {
    const res = await fetch("/api/v1/usage/cdrs");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to load CDRs";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function ingest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const body: Record<string, unknown> = {
      source: form.source,
      source_record_id: form.source_record_id,
      msisdn: form.msisdn,
      service_type: form.service_type,
      event_time: form.event_time,
      destination: form.destination || undefined,
      network_code: form.network_code || undefined,
    };
    if (form.service_type === "voice") {
      body.duration_seconds = form.duration_seconds;
    } else {
      body.usage_units = form.usage_units;
    }

    const res = await fetch("/api/v1/usage/cdrs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to ingest CDR";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("CDR ingested successfully");
    setForm(defaultForm());
    load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.source_record_id.toLowerCase().includes(query) ||
      row.msisdn.toLowerCase().includes(query);
    const matchesService = serviceFilter === "all" || row.service_type === serviceFilter;
    return matchesSearch && matchesService;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emptyRows = Math.max(0, PAGE_SIZE - pagedRows.length);

  return (
    <AdminShell title="Usage Ingestion Pipeline">
      <div className="flex min-h-[calc(100vh-220px)] flex-col gap-5">
      <form onSubmit={ingest} className="mb-6 grid gap-3 md:grid-cols-3">
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Source record id" value={form.source_record_id} onChange={(e) => setForm({ ...form, source_record_id: e.target.value })} />
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="MSISDN" value={form.msisdn} onChange={(e) => setForm({ ...form, msisdn: e.target.value })} />
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.service_type} onChange={(e) => setForm({ ...form, service_type: e.target.value })}>
          <option value="voice">Voice</option>
          <option value="sms">SMS</option>
          <option value="data">Data</option>
        </select>
        {form.service_type === "voice" ? (
          <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" type="number" placeholder="Duration seconds" value={form.duration_seconds} onChange={(e) => setForm({ ...form, duration_seconds: Number(e.target.value) })} />
        ) : (
          <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" type="number" placeholder="Usage units" value={form.usage_units} onChange={(e) => setForm({ ...form, usage_units: Number(e.target.value) })} />
        )}
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Destination" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} />
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400">Ingest CDR</button>
      </form>

      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}

      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by record id or MSISDN"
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
        resultLabel={`${filteredRows.length} CDRs`}
      />

      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
        <div className="overflow-x-auto">
        <table className="listing-table">
          <thead className="text-left text-slate-300">
            <tr>
              <th className="px-3 py-2">Record ID</th>
              <th className="px-3 py-2">MSISDN</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Event Time</th>
              <th className="px-3 py-2">Normalized</th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row) => (
              <tr key={row.id} className="text-slate-100">
                <td className="px-3 py-2">{row.source_record_id}</td>
                <td className="px-3 py-2">{row.msisdn}</td>
                <td className="px-3 py-2 uppercase">{row.service_type}</td>
                <td className="px-3 py-2">{new Date(row.event_time).toLocaleString()}</td>
                <td className="px-3 py-2">
                  {row.usage_records?.[0]
                    ? `${row.usage_records[0].quantity} ${row.usage_records[0].unit_type}`
                    : "-"}
                </td>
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
