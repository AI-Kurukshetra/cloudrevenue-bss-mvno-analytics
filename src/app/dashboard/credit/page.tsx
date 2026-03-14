"use client";
import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Account = { id: string; account_number: string };
type Profile = { id: string; credit_score: number; credit_limit: number; deposit_amount: number; risk_level: string; status: string; accounts?: { account_number: string } };

export default function CreditPage() {
  const PAGE_SIZE = 10;
  const defaultForm = (accountId = "") => ({
    account_id: accountId,
    credit_score: 700,
    credit_limit: 100,
    deposit_amount: 0,
    risk_level: "medium",
    status: "active",
  });
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [rows, setRows] = useState<Profile[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("all");
  const [form, setForm] = useState(defaultForm());

  async function load() {
    const [accRes, profRes] = await Promise.all([fetch("/api/v1/accounts"), fetch("/api/v1/credit/profiles")]);
    const acc = await accRes.json();
    const prof = await profRes.json();
    if (!accRes.ok) {
      const message = acc.error || "Failed accounts";
      setError(message);
      toastError(message);
      return;
    }
    if (!profRes.ok) {
      const message = prof.error || "Failed profiles";
      setError(message);
      toastError(message);
      return;
    }
    setAccounts(acc.data || []);
    setRows(prof.data || []);
    if (!form.account_id && acc.data?.[0]?.id) setForm(defaultForm(acc.data[0].id));
  }
  useEffect(() => { load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/credit/profiles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Save failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Credit profile saved successfully");
    setForm(defaultForm(accounts[0]?.id || ""));
    await load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = query === "" || (row.accounts?.account_number || "").toLowerCase().includes(query);
    const matchesRisk = riskFilter === "all" || row.risk_level === riskFilter;
    return matchesSearch && matchesRisk;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminShell title="Credit Management">
      <form onSubmit={saveProfile} className="mb-6 grid gap-3 md:grid-cols-6">
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.account_id} onChange={(e)=>setForm({...form,account_id:e.target.value})}>
          {accounts.map((a)=><option key={a.id} value={a.id}>{a.account_number}</option>)}
        </select>
        <input type="number" className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.credit_score} onChange={(e)=>setForm({...form,credit_score:Number(e.target.value)})}/>
        <input type="number" className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.credit_limit} onChange={(e)=>setForm({...form,credit_limit:Number(e.target.value)})}/>
        <input type="number" className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.deposit_amount} onChange={(e)=>setForm({...form,deposit_amount:Number(e.target.value)})}/>
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.risk_level} onChange={(e)=>setForm({...form,risk_level:e.target.value})}><option value="low">low</option><option value="medium">medium</option><option value="high">high</option></select>
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Save Credit Profile</button>
      </form>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by account number"
        filters={[
          {
            value: riskFilter,
            onChange: (value) => {
              setRiskFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Risk Levels", value: "all" },
              { label: "Low", value: "low" },
              { label: "Medium", value: "medium" },
              { label: "High", value: "high" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} credit profiles`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
      <ul className="space-y-2 p-4">
        {pagedRows.map((r)=><li key={r.id} className="rounded-lg border border-white/10 bg-slate-900/60 p-3 text-sm text-slate-100">{r.accounts?.account_number} | Score {r.credit_score} | Limit {r.credit_limit} | Deposit {r.deposit_amount} | {r.risk_level}</li>)}
      </ul>
      </ListingPanel>
    </AdminShell>
  );
}
