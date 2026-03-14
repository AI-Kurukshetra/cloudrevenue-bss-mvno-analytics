"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Alert = {
  id: string;
  severity: string;
  alert_type: string;
  alert_message: string;
  status: "open" | "investigating" | "closed";
  detected_at: string;
  subscriptions?: { msisdn: string };
};

export default function FraudPage() {
  const PAGE_SIZE = 12;
  const [rows, setRows] = useState<Alert[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");

  async function load() {
    const res = await fetch("/api/v1/fraud/alerts");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to load fraud alerts";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function runFraud() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/fraud/run", { method: "POST" });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      const message = json.error || "Fraud run failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Fraud scan completed successfully");
    await load();
  }

  async function updateStatus(alertId: string, status: Alert["status"]) {
    setError(null);
    const res = await fetch("/api/v1/fraud/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alert_id: alertId, status }),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to update status";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Fraud alert updated");
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.alert_type.toLowerCase().includes(query) ||
      row.alert_message.toLowerCase().includes(query) ||
      (row.subscriptions?.msisdn || "").toLowerCase().includes(query);
    const matchesSeverity = severityFilter === "all" || row.severity === severityFilter;
    return matchesSearch && matchesSeverity;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emptyRows = Math.max(0, PAGE_SIZE - pagedRows.length);

  return (
    <AdminShell title="Fraud Detection">
      <div className="flex min-h-[calc(100vh-220px)] flex-col gap-5">
      <button
        onClick={runFraud}
        disabled={busy}
        className="mb-5 rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
      >
        Run Fraud Scan
      </button>
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by alert type, message, or MSISDN"
        filters={[
          {
            value: severityFilter,
            onChange: (value) => {
              setSeverityFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Severities", value: "all" },
              { label: "Low", value: "low" },
              { label: "Medium", value: "medium" },
              { label: "High", value: "high" },
              { label: "Critical", value: "critical" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} alerts`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
        <div className="overflow-x-auto">
        <table className="listing-table">
          <thead className="text-left text-slate-300">
            <tr>
              <th className="px-3 py-2">Severity</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Message</th>
              <th className="px-3 py-2">MSISDN</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((r) => (
              <tr key={r.id} className="text-slate-100">
                <td className="px-3 py-2 uppercase">{r.severity}</td>
                <td className="px-3 py-2">{r.alert_type}</td>
                <td className="px-3 py-2">{r.alert_message}</td>
                <td className="px-3 py-2">{r.subscriptions?.msisdn || "-"}</td>
                <td className="px-3 py-2">{r.status}</td>
                <td className="px-3 py-2">
                  <select
                    className="rounded border border-white/20 bg-slate-900/80 px-2 py-1 text-xs"
                    value={r.status}
                    onChange={(e) => updateStatus(r.id, e.target.value as Alert["status"])}
                  >
                    <option value="open">open</option>
                    <option value="investigating">investigating</option>
                    <option value="closed">closed</option>
                  </select>
                </td>
              </tr>
            ))}
            {Array.from({ length: emptyRows }).map((_, index) => (
              <tr key={`empty-${index}`} className="table-empty-row">
                <td colSpan={6}>.</td>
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
