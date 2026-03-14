"use client";
import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Promo = { id: string; code: string; name: string; discount_type: string; discount_value: number; status: string };
type Sub = { id: string; msisdn: string };

export default function CampaignsPage() {
  const PAGE_SIZE = 10;
  const defaultForm = () => ({
    code: "",
    name: "",
    discount_type: "percent",
    discount_value: 10,
    service_type: "voice",
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    status: "active",
  });
  const [rows, setRows] = useState<Promo[]>([]);
  const [page, setPage] = useState(1);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [form, setForm] = useState(defaultForm);
  const [assign, setAssign] = useState({ promotion_id: "", subscription_id: "" });

  async function load() {
    const [promoRes, subRes] = await Promise.all([fetch("/api/v1/campaigns"), fetch("/api/v1/subscriptions")]);
    const promo = await promoRes.json();
    const sub = await subRes.json();
    if (!promoRes.ok) {
      const message = promo.error || "Failed promotions";
      setError(message);
      toastError(message);
      return;
    }
    if (!subRes.ok) {
      const message = sub.error || "Failed subscriptions";
      setError(message);
      toastError(message);
      return;
    }
    setRows(promo.data || []);
    setSubs(sub.data || []);
    if (!assign.promotion_id && promo.data?.[0]?.id) setAssign((a) => ({ ...a, promotion_id: promo.data[0].id }));
    if (!assign.subscription_id && sub.data?.[0]?.id) setAssign((a) => ({ ...a, subscription_id: sub.data[0].id }));
  }
  useEffect(() => { load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createPromo(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/campaigns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, discount_value: Number(form.discount_value) }) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Promotion create failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Promotion created successfully");
    setForm(defaultForm());
    await load();
  }
  async function assignPromo() {
    setError(null);
    const res = await fetch("/api/v1/campaigns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(assign) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Assign failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Promotion assigned successfully");
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.code.toLowerCase().includes(query) ||
      row.name.toLowerCase().includes(query);
    const matchesType = typeFilter === "all" || row.discount_type === typeFilter;
    return matchesSearch && matchesType;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminShell title="Campaign & Promotion Engine">
      <form onSubmit={createPromo} className="mb-6 grid gap-3 md:grid-cols-6">
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Code" value={form.code} onChange={(e)=>setForm({...form,code:e.target.value})}/>
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Name" value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})}/>
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.discount_type} onChange={(e)=>setForm({...form,discount_type:e.target.value})}><option value="percent">percent</option><option value="fixed">fixed</option></select>
        <input type="number" className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.discount_value} onChange={(e)=>setForm({...form,discount_value:Number(e.target.value)})}/>
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.service_type} onChange={(e)=>setForm({...form,service_type:e.target.value})}><option value="voice">voice</option><option value="sms">sms</option><option value="data">data</option></select>
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Create Promotion</button>
      </form>
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={assign.promotion_id} onChange={(e)=>setAssign({...assign,promotion_id:e.target.value})}>
          {rows.map((r)=> <option key={r.id} value={r.id}>{r.code}</option>)}
        </select>
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={assign.subscription_id} onChange={(e)=>setAssign({...assign,subscription_id:e.target.value})}>
          {subs.map((s)=> <option key={s.id} value={s.id}>{s.msisdn}</option>)}
        </select>
        <button type="button" onClick={assignPromo} className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-slate-950">Assign to Subscription</button>
      </div>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by code or promotion name"
        filters={[
          {
            value: typeFilter,
            onChange: (value) => {
              setTypeFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Discount Types", value: "all" },
              { label: "Percent", value: "percent" },
              { label: "Fixed", value: "fixed" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} promotions`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
      <ul className="space-y-2 p-4">
        {pagedRows.map((r)=><li key={r.id} className="rounded-lg border border-white/10 bg-slate-900/60 p-3 text-sm text-slate-100">{r.code} | {r.name} | {r.discount_type}:{r.discount_value} | {r.status}</li>)}
      </ul>
      </ListingPanel>
    </AdminShell>
  );
}
