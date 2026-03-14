"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Partner = {
  id: string;
  name: string;
  partner_type: string;
  status: string;
  contact_email: string | null;
  partner_api_keys?: { id: string; key_name: string; status: string; created_at: string }[];
};

export default function PartnersPage() {
  const PAGE_SIZE = 10;
  const [rows, setRows] = useState<Partner[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [form, setForm] = useState({
    name: "",
    partner_type: "carrier",
    contact_email: "",
    status: "active",
  });

  async function load() {
    const res = await fetch("/api/v1/partners");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to load partners";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createPartner(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/partners", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to create partner";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Partner added successfully");
    setForm({ name: "", partner_type: "carrier", contact_email: "", status: "active" });
    await load();
  }

  async function createKey(partnerId: string) {
    setError(null);
    setGeneratedKey(null);
    const res = await fetch("/api/v1/partners/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partner_id: partnerId, key_name: `default-${Date.now()}` }),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to create key";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("API key generated successfully");
    setGeneratedKey(json.data.api_key);
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.name.toLowerCase().includes(query) ||
      (row.contact_email || "").toLowerCase().includes(query);
    const matchesType = typeFilter === "all" || row.partner_type === typeFilter;
    return matchesSearch && matchesType;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminShell title="Partners & Integrations">
      <form onSubmit={createPartner} className="mb-6 grid gap-3 md:grid-cols-4">
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Partner name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.partner_type} onChange={(e) => setForm({ ...form, partner_type: e.target.value })}>
          <option value="carrier">Carrier</option>
          <option value="payment_provider">Payment Provider</option>
          <option value="reseller">Reseller</option>
          <option value="integrator">Integrator</option>
        </select>
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Contact email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Add Partner</button>
      </form>

      {generatedKey ? (
        <p className="mb-4 rounded border border-amber-400/50 bg-amber-200/10 px-3 py-2 text-sm text-amber-200">
          New API key (showing once): {generatedKey}
        </p>
      ) : null}
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}

      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by partner name or email"
        filters={[
          {
            value: typeFilter,
            onChange: (value) => {
              setTypeFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Partner Types", value: "all" },
              { label: "Carrier", value: "carrier" },
              { label: "Payment Provider", value: "payment_provider" },
              { label: "Reseller", value: "reseller" },
              { label: "Integrator", value: "integrator" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} partners`}
      />

      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
      <div className="space-y-4 p-4">
        {pagedRows.map((p) => (
          <div key={p.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-lg font-semibold text-white">{p.name}</p>
                <p className="text-sm text-slate-300">
                  {p.partner_type} | {p.contact_email || "-"} | {p.status}
                </p>
              </div>
              <button type="button" onClick={() => createKey(p.id)} className="rounded bg-cyan-500 px-3 py-2 text-sm font-medium text-slate-950">
                Generate API Key
              </button>
            </div>
            <div className="mt-3 grid gap-2 md:grid-cols-3">
              {(p.partner_api_keys || []).map((k) => (
                <div key={k.id} className="rounded border border-white/10 p-2 text-xs text-slate-200">
                  {k.key_name} | {k.status} | {new Date(k.created_at).toLocaleDateString()}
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
