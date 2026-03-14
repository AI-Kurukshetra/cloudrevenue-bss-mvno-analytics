"use client";
import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Rate = { id: string; base_currency: string; quote_currency: string; rate: number; effective_date: string };

export default function CurrencyPage() {
  const PAGE_SIZE = 10;
  const defaultForm = () => ({
    base_currency: "USD",
    quote_currency: "INR",
    rate: 83.2,
    effective_date: new Date().toISOString().slice(0, 10),
  });
  const [rows, setRows] = useState<Rate[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(defaultForm);

  async function load() {
    const res = await fetch("/api/v1/exchange-rates");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to load rates";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }
  useEffect(() => { load(); }, []);

  async function saveRate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/exchange-rates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, rate: Number(form.rate) }) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Save failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Exchange rate saved successfully");
    setForm(defaultForm());
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    return (
      query === "" ||
      row.base_currency.toLowerCase().includes(query) ||
      row.quote_currency.toLowerCase().includes(query)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminShell title="Multi-currency & Exchange Rates">
      <form onSubmit={saveRate} className="mb-6 grid gap-3 md:grid-cols-5">
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.base_currency} onChange={(e)=>setForm({...form,base_currency:e.target.value.toUpperCase()})}/>
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.quote_currency} onChange={(e)=>setForm({...form,quote_currency:e.target.value.toUpperCase()})}/>
        <input type="number" step="0.0001" className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.rate} onChange={(e)=>setForm({...form,rate:Number(e.target.value)})}/>
        <input type="date" className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.effective_date} onChange={(e)=>setForm({...form,effective_date:e.target.value})}/>
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Save Rate</button>
      </form>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by currency pair"
        resultLabel={`${filteredRows.length} exchange rates`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
      <ul className="space-y-2 p-4">
        {pagedRows.map((r)=><li key={r.id} className="rounded-lg border border-white/10 bg-slate-900/60 p-3 text-sm text-slate-100">{r.base_currency}/{r.quote_currency} = {r.rate} ({r.effective_date})</li>)}
      </ul>
      </ListingPanel>
    </AdminShell>
  );
}
