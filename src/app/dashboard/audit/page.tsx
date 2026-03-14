"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";

type AuditLog = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  actor_user_id: string | null;
  created_at: string;
  metadata: Record<string, unknown>;
};

export default function AuditPage() {
  const PAGE_SIZE = 12;
  const [rows, setRows] = useState<AuditLog[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  async function load() {
    const res = await fetch("/api/v1/audit/logs");
    const json = await res.json();
    if (!res.ok) return setError(json.error || "Failed to load audit logs");
    setRows(json.data || []);
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    return (
      query === "" ||
      row.action.toLowerCase().includes(query) ||
      row.entity_type.toLowerCase().includes(query) ||
      (row.entity_id || "").toLowerCase().includes(query) ||
      (row.actor_user_id || "").toLowerCase().includes(query)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emptyRows = Math.max(0, PAGE_SIZE - pagedRows.length);

  useEffect(() => {
    load();
  }, []);

  return (
    <AdminShell title="Audit & Compliance">
      <div className="flex min-h-[calc(100vh-220px)] flex-col gap-5">
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by action, entity, or actor"
        resultLabel={`${filteredRows.length} audit logs`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
        <div className="overflow-x-auto">
        <table className="listing-table">
          <thead className="text-left text-slate-300">
            <tr>
              <th className="px-3 py-2">Time</th>
              <th className="px-3 py-2">Action</th>
              <th className="px-3 py-2">Entity</th>
              <th className="px-3 py-2">Actor</th>
              <th className="px-3 py-2">Metadata</th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((r) => (
              <tr key={r.id} className="text-slate-100">
                <td className="px-3 py-2">{new Date(r.created_at).toLocaleString()}</td>
                <td className="px-3 py-2">{r.action}</td>
                <td className="px-3 py-2">
                  {r.entity_type} {r.entity_id ? `(${r.entity_id.slice(0, 8)}...)` : ""}
                </td>
                <td className="px-3 py-2">{r.actor_user_id ? `${r.actor_user_id.slice(0, 8)}...` : "-"}</td>
                <td className="px-3 py-2 text-xs text-slate-300">{JSON.stringify(r.metadata)}</td>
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
