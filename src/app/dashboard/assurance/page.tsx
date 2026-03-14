"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Check = {
  id: string;
  check_name: string;
  expected_amount: number;
  actual_amount: number;
  variance_amount: number;
  status: string;
  created_at: string;
};

export default function AssurancePage() {
  const PAGE_SIZE = 12;
  const [rows, setRows] = useState<Check[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  async function load() {
    const res = await fetch("/api/v1/assurance/checks");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to load assurance checks";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function run() {
    setError(null);
    const res = await fetch("/api/v1/assurance/run", { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Assurance run failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Assurance run completed successfully");
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = query === "" || row.check_name.toLowerCase().includes(query);
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emptyRows = Math.max(0, PAGE_SIZE - pagedRows.length);

  return (
    <AdminShell title="Revenue Assurance">
      <div className="flex min-h-[calc(100vh-220px)] flex-col gap-5">
      <button onClick={run} className="mb-5 rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400">
        Run Assurance Check
      </button>
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by check name"
        filters={[
          {
            value: statusFilter,
            onChange: (value) => {
              setStatusFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Statuses", value: "all" },
              { label: "OK", value: "ok" },
              { label: "Warning", value: "warning" },
              { label: "Critical", value: "critical" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} checks`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
        <div className="overflow-x-auto">
        <table className="listing-table">
          <thead className="text-left text-slate-300">
            <tr>
              <th className="px-3 py-2">Check</th>
              <th className="px-3 py-2">Expected</th>
              <th className="px-3 py-2">Actual</th>
              <th className="px-3 py-2">Variance</th>
              <th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((r) => (
              <tr key={r.id} className="text-slate-100">
                <td className="px-3 py-2">{r.check_name}</td>
                <td className="px-3 py-2">{r.expected_amount}</td>
                <td className="px-3 py-2">{r.actual_amount}</td>
                <td className="px-3 py-2">{r.variance_amount}</td>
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
