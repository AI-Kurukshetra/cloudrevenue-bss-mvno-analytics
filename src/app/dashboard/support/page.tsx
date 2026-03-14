"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import { StatusDotIcon, SupportIcon, TicketIcon } from "@/components/ui/icons";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Ticket = { id: string; subject: string; priority: string; status: string; accounts?: { account_number: string } };

export default function SupportPage() {
  const PAGE_SIZE = 10;
  const [rows, setRows] = useState<Ticket[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");

  async function load() {
    const res = await fetch("/api/v1/support/tickets");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to load tickets";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/support/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, description, priority }),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to create ticket";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Support ticket created successfully");
    setSubject("");
    setDescription("");
    setPriority("medium");
    await load();
  }

  async function updateStatus(id: string, status: string) {
    setError(null);
    const res = await fetch("/api/v1/support/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket_id: id, status }),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Update failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Ticket status updated");
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.subject.toLowerCase().includes(query) ||
      (row.accounts?.account_number || "").toLowerCase().includes(query);
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminShell title="Customer Support Dashboard">
      <form onSubmit={createTicket} className="mb-6 grid gap-3 md:grid-cols-4">
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="low">low</option><option value="medium">medium</option><option value="high">high</option><option value="critical">critical</option>
        </select>
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Create Ticket</button>
      </form>
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by subject or account"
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
              { label: "Closed", value: "closed" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} tickets`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
      <div className="space-y-3 p-4">
        {pagedRows.map((r) => (
          <div key={r.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <TicketIcon className="h-4 w-4 text-cyan-300" />
                  <p className="truncate text-white">{r.subject}</p>
                </div>
                <p className="mt-2 text-xs text-slate-300">Priority: {r.priority} | Account: {r.accounts?.account_number || "-"}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <div className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/70 px-3 py-1 text-xs text-slate-200">
                  <StatusDotIcon className="h-2.5 w-2.5 text-emerald-400" />
                  <span>{r.status}</span>
                </div>
                <SupportIcon className="h-4 w-4 text-slate-400" />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-end gap-2">
              <select className="rounded border border-white/20 bg-slate-900/80 px-2 py-1 text-xs" value={r.status} onChange={(e) => updateStatus(r.id, e.target.value)}>
                <option value="open">open</option><option value="in_progress">in_progress</option><option value="resolved">resolved</option><option value="closed">closed</option>
              </select>
            </div>
          </div>
        ))}
      </div>
      </ListingPanel>
    </AdminShell>
  );
}
