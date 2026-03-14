"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Customer = { id: string; customer_number: string; full_name: string | null; business_name: string | null };
type Account = {
  id: string;
  account_number: string;
  account_type: string;
  currency: string;
  status: string;
  credit_limit: number;
  customers?: { customer_number: string; full_name: string | null; business_name: string | null };
};

export default function AccountsPage() {
  const PAGE_SIZE = 12;
  const defaultForm = (customerId = "") => ({
    customer_id: customerId,
    account_type: "prepaid",
    currency: "USD",
    credit_limit: 0,
  });
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [rows, setRows] = useState<Account[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [form, setForm] = useState(defaultForm());

  async function load() {
    const [customersRes, accountsRes] = await Promise.all([
      fetch("/api/v1/customers"),
      fetch("/api/v1/accounts"),
    ]);
    const customersJson = await customersRes.json();
    const accountsJson = await accountsRes.json();
    if (!customersRes.ok) {
      const message = customersJson.error || "Failed to load customers";
      setError(message);
      toastError(message);
      return;
    }
    if (!accountsRes.ok) {
      const message = accountsJson.error || "Failed to load accounts";
      setError(message);
      toastError(message);
      return;
    }
    setCustomers(customersJson.data || []);
    setRows(accountsJson.data || []);
    if (!form.customer_id && customersJson.data?.[0]?.id) {
      setForm(defaultForm(customersJson.data[0].id));
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createAccount(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to create account";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Account added successfully");
    const firstCustomerId = customers[0]?.id || "";
    setForm(defaultForm(firstCustomerId));
    load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const customerName = row.customers?.full_name || row.customers?.business_name || "";
    const matchesSearch =
      query === "" ||
      row.account_number.toLowerCase().includes(query) ||
      customerName.toLowerCase().includes(query) ||
      (row.customers?.customer_number || "").toLowerCase().includes(query);
    const matchesType = typeFilter === "all" || row.account_type === typeFilter;
    return matchesSearch && matchesType;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emptyRows = Math.max(0, PAGE_SIZE - pagedRows.length);

  return (
    <AdminShell title="Account Management">
      <div className="flex min-h-[calc(100vh-220px)] flex-col gap-5">
      <form onSubmit={createAccount} className="mb-6 grid gap-3 md:grid-cols-4">
        <select
          className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white"
          value={form.customer_id}
          onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
        >
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.customer_number} - {c.full_name || c.business_name}
            </option>
          ))}
        </select>
        <select
          className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white"
          value={form.account_type}
          onChange={(e) => setForm({ ...form, account_type: e.target.value })}
        >
          <option value="prepaid">Prepaid</option>
          <option value="postpaid">Postpaid</option>
          <option value="hybrid">Hybrid</option>
        </select>
        <input
          className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white"
          placeholder="Credit limit"
          type="number"
          value={form.credit_limit}
          onChange={(e) => setForm({ ...form, credit_limit: Number(e.target.value) })}
        />
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400">
          Add Account
        </button>
      </form>

      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}

      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by account number or customer"
        filters={[
          {
            value: typeFilter,
            onChange: (value) => {
              setTypeFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Types", value: "all" },
              { label: "Prepaid", value: "prepaid" },
              { label: "Postpaid", value: "postpaid" },
              { label: "Hybrid", value: "hybrid" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} accounts`}
      />

      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
        <div className="overflow-x-auto">
        <table className="listing-table">
          <thead className="text-left text-slate-300">
            <tr>
              <th className="px-3 py-2">Account</th>
              <th className="px-3 py-2">Customer</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Credit Limit</th>
              <th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row) => (
              <tr key={row.id} className="text-slate-100">
                <td className="px-3 py-2">{row.account_number}</td>
                <td className="px-3 py-2">
                  {row.customers?.customer_number} - {row.customers?.full_name || row.customers?.business_name}
                </td>
                <td className="px-3 py-2">{row.account_type}</td>
                <td className="px-3 py-2">{row.credit_limit}</td>
                <td className="px-3 py-2">{row.status}</td>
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
