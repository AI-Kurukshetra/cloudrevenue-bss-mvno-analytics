"use client";
import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Account = { id: string; account_number: string };
type Wallet = { id: string; balance: number; currency: string; accounts?: { account_number: string } };

export default function PrepaidPage() {
  const PAGE_SIZE = 10;
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [accountId, setAccountId] = useState("");
  const [amount, setAmount] = useState(10);

  async function load() {
    const [accRes, walRes] = await Promise.all([fetch("/api/v1/accounts"), fetch("/api/v1/prepaid/wallets")]);
    const acc = await accRes.json();
    const wal = await walRes.json();
    if (!accRes.ok) {
      const message = acc.error || "Failed to load accounts";
      setError(message);
      toastError(message);
      return;
    }
    if (!walRes.ok) {
      const message = wal.error || "Failed to load wallets";
      setError(message);
      toastError(message);
      return;
    }
    setAccounts(acc.data || []);
    setWallets(wal.data || []);
    if (!accountId && acc.data?.[0]?.id) setAccountId(acc.data[0].id);
  }
  useEffect(() => { load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createWallet() {
    setError(null);
    const res = await fetch("/api/v1/prepaid/wallets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ account_id: accountId, currency: "USD" }) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to create wallet";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Wallet created successfully");
    setAmount(10);
    await load();
  }
  async function topup() {
    setError(null);
    const res = await fetch("/api/v1/prepaid/topup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ account_id: accountId, amount }) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Topup failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Top-up completed successfully");
    setAmount(10);
    await load();
  }
  async function debit() {
    setError(null);
    const res = await fetch("/api/v1/prepaid/debit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ account_id: accountId, amount }) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Debit failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Debit completed successfully");
    setAmount(10);
    await load();
  }

  const filteredRows = wallets.filter((row) => {
    const query = search.trim().toLowerCase();
    return query === "" || (row.accounts?.account_number || "").toLowerCase().includes(query);
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminShell title="Prepaid Balance Management">
      <div className="mb-6 grid gap-3 md:grid-cols-4">
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.account_number}</option>)}
        </select>
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        <button type="button" onClick={createWallet} className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Create Wallet</button>
        <div className="flex gap-2">
          <button type="button" onClick={topup} className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-slate-950">Top-up</button>
          <button type="button" onClick={debit} className="rounded-lg bg-amber-400 px-4 py-2 font-medium text-slate-950">Debit</button>
        </div>
      </div>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by account number"
        resultLabel={`${filteredRows.length} wallets`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
      <ul className="space-y-2 p-4">
        {pagedRows.map((w) => (
          <li key={w.id} className="rounded-lg border border-white/10 bg-slate-900/60 p-3 text-sm text-slate-100">
            {w.accounts?.account_number} | Balance: {w.balance} {w.currency}
          </li>
        ))}
      </ul>
      </ListingPanel>
    </AdminShell>
  );
}
