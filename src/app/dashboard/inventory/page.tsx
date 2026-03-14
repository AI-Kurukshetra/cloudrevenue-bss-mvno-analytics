"use client";
import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Item = { id: string; iccid: string; imsi: string | null; msisdn: string | null; status: string; assigned_subscription_id: string | null };
type Sub = { id: string; msisdn: string };

export default function InventoryPage() {
  const PAGE_SIZE = 10;
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState({ iccid: "", imsi: "", msisdn: "", status: "available" });
  const [assign, setAssign] = useState({ sim_id: "", subscription_id: "" });

  async function load() {
    const [itemRes, subRes] = await Promise.all([fetch("/api/v1/inventory/items"), fetch("/api/v1/subscriptions")]);
    const itemJson = await itemRes.json();
    const subJson = await subRes.json();
    if (!itemRes.ok) {
      const message = itemJson.error || "Failed inventory";
      setError(message);
      toastError(message);
      return;
    }
    if (!subRes.ok) {
      const message = subJson.error || "Failed subscriptions";
      setError(message);
      toastError(message);
      return;
    }
    setItems(itemJson.data || []);
    setSubs(subJson.data || []);
    if (!assign.sim_id && itemJson.data?.[0]?.id) setAssign((a) => ({ ...a, sim_id: itemJson.data[0].id }));
    if (!assign.subscription_id && subJson.data?.[0]?.id) setAssign((a) => ({ ...a, subscription_id: subJson.data[0].id }));
  }
  useEffect(() => { load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/inventory/items", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Add failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Inventory item added successfully");
    setForm({ iccid: "", imsi: "", msisdn: "", status: "available" });
    await load();
  }
  async function assignItem() {
    setError(null);
    const res = await fetch("/api/v1/inventory/assign", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(assign) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Assign failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("SIM assigned successfully");
    await load();
  }

  const filteredRows = items.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.iccid.toLowerCase().includes(query) ||
      (row.imsi || "").toLowerCase().includes(query) ||
      (row.msisdn || "").toLowerCase().includes(query);
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminShell title="Inventory Management">
      <form onSubmit={addItem} className="mb-6 grid gap-3 md:grid-cols-5">
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="ICCID" value={form.iccid} onChange={(e)=>setForm({...form,iccid:e.target.value})}/>
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="IMSI" value={form.imsi} onChange={(e)=>setForm({...form,imsi:e.target.value})}/>
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="MSISDN" value={form.msisdn} onChange={(e)=>setForm({...form,msisdn:e.target.value})}/>
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})}>
          <option value="available">available</option><option value="assigned">assigned</option><option value="blocked">blocked</option><option value="retired">retired</option>
        </select>
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Add SIM</button>
      </form>
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={assign.sim_id} onChange={(e)=>setAssign({...assign,sim_id:e.target.value})}>
          {items.map((i)=><option key={i.id} value={i.id}>{i.iccid}</option>)}
        </select>
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={assign.subscription_id} onChange={(e)=>setAssign({...assign,subscription_id:e.target.value})}>
          {subs.map((s)=><option key={s.id} value={s.id}>{s.msisdn}</option>)}
        </select>
        <button type="button" onClick={assignItem} className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-slate-950">Assign SIM</button>
      </div>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by ICCID, IMSI, or MSISDN"
        filters={[
          {
            value: statusFilter,
            onChange: (value) => {
              setStatusFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Statuses", value: "all" },
              { label: "Available", value: "available" },
              { label: "Assigned", value: "assigned" },
              { label: "Blocked", value: "blocked" },
              { label: "Retired", value: "retired" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} inventory items`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
      <ul className="space-y-2 p-4">
        {pagedRows.map((i)=><li key={i.id} className="rounded-lg border border-white/10 bg-slate-900/60 p-3 text-sm text-slate-100">{i.iccid} | {i.msisdn || "-"} | {i.status}</li>)}
      </ul>
      </ListingPanel>
    </AdminShell>
  );
}
