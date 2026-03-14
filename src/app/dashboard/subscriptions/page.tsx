"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Entity = { id: string; customer_number?: string; account_number?: string; code?: string; name?: string; full_name?: string | null; business_name?: string | null };
type Subscription = {
  id: string;
  msisdn: string;
  status: string;
  customers?: { customer_number: string; full_name: string | null; business_name: string | null };
  accounts?: { account_number: string };
  plans?: { code: string; name: string };
};

export default function SubscriptionsPage() {
  const PAGE_SIZE = 12;
  const defaultForm = (customerId = "", accountId = "", planId = "") => ({
    customer_id: customerId,
    account_id: accountId,
    plan_id: planId,
    msisdn: "",
  });
  const [customers, setCustomers] = useState<Entity[]>([]);
  const [accounts, setAccounts] = useState<Entity[]>([]);
  const [plans, setPlans] = useState<Entity[]>([]);
  const [rows, setRows] = useState<Subscription[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState(defaultForm());

  async function load() {
    const [customersRes, accountsRes, plansRes, subscriptionsRes] = await Promise.all([
      fetch("/api/v1/customers"),
      fetch("/api/v1/accounts"),
      fetch("/api/v1/plans"),
      fetch("/api/v1/subscriptions"),
    ]);
    const customersJson = await customersRes.json();
    const accountsJson = await accountsRes.json();
    const plansJson = await plansRes.json();
    const subscriptionsJson = await subscriptionsRes.json();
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
    if (!plansRes.ok) {
      const message = plansJson.error || "Failed to load plans";
      setError(message);
      toastError(message);
      return;
    }
    if (!subscriptionsRes.ok) {
      const message = subscriptionsJson.error || "Failed to load subscriptions";
      setError(message);
      toastError(message);
      return;
    }
    setCustomers(customersJson.data || []);
    setAccounts(accountsJson.data || []);
    setPlans(plansJson.data || []);
    setRows(subscriptionsJson.data || []);
    setForm((f) =>
      f.customer_id || f.account_id || f.plan_id || f.msisdn
        ? {
            customer_id: f.customer_id || customersJson.data?.[0]?.id || "",
            account_id: f.account_id || accountsJson.data?.[0]?.id || "",
            plan_id: f.plan_id || plansJson.data?.[0]?.id || "",
            msisdn: f.msisdn,
          }
        : defaultForm(customersJson.data?.[0]?.id || "", accountsJson.data?.[0]?.id || "", plansJson.data?.[0]?.id || "")
    );
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createSubscription(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to create subscription";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Subscription created successfully");
    setForm(defaultForm(customers[0]?.id || "", accounts[0]?.id || "", plans[0]?.id || ""));
    load();
  }

  async function lifecycle(id: string, action: "activate" | "suspend" | "terminate") {
    setError(null);
    const res = await fetch(`/api/v1/subscriptions/${id}/${action}`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || `Failed to ${action} subscription`;
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess(`Subscription ${action}d successfully`);
    load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.msisdn.toLowerCase().includes(query) ||
      (row.accounts?.account_number || "").toLowerCase().includes(query) ||
      (row.plans?.code || "").toLowerCase().includes(query) ||
      (row.plans?.name || "").toLowerCase().includes(query) ||
      (row.customers?.customer_number || "").toLowerCase().includes(query) ||
      (row.customers?.full_name || row.customers?.business_name || "").toLowerCase().includes(query);
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emptyRows = Math.max(0, PAGE_SIZE - pagedRows.length);

  return (
    <AdminShell title="Subscription Lifecycle">
      <div className="flex min-h-[calc(100vh-220px)] flex-col gap-5">
      <form onSubmit={createSubscription} className="mb-6 grid gap-3 md:grid-cols-5">
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.customer_number} - {c.full_name || c.business_name}
            </option>
          ))}
        </select>
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.account_id} onChange={(e) => setForm({ ...form, account_id: e.target.value })}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.account_number}
            </option>
          ))}
        </select>
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.plan_id} onChange={(e) => setForm({ ...form, plan_id: e.target.value })}>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} - {p.name}
            </option>
          ))}
        </select>
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="MSISDN (+1555...)" value={form.msisdn} onChange={(e) => setForm({ ...form, msisdn: e.target.value })} />
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400">Create Subscription</button>
      </form>

      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}

      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by MSISDN, customer, account, or plan"
        filters={[
          {
            value: statusFilter,
            onChange: (value) => {
              setStatusFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Statuses", value: "all" },
              { label: "Pending", value: "pending" },
              { label: "Active", value: "active" },
              { label: "Suspended", value: "suspended" },
              { label: "Terminated", value: "terminated" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} subscriptions`}
      />

      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
        <div className="overflow-x-auto">
        <table className="listing-table">
          <thead className="text-left text-slate-300">
            <tr>
              <th className="px-3 py-2">MSISDN</th>
              <th className="px-3 py-2">Customer</th>
              <th className="px-3 py-2">Account</th>
              <th className="px-3 py-2">Plan</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row) => (
              <tr key={row.id} className="text-slate-100">
                <td className="px-3 py-2">{row.msisdn}</td>
                <td className="px-3 py-2">{row.customers?.customer_number}</td>
                <td className="px-3 py-2">{row.accounts?.account_number}</td>
                <td className="px-3 py-2">{row.plans?.code}</td>
                <td className="px-3 py-2">{row.status}</td>
                <td className="px-3 py-2">
                  <div className="flex gap-2">
                    <button type="button" onClick={() => lifecycle(row.id, "activate")} className="rounded bg-emerald-500 px-2 py-1 text-xs text-slate-950">Activate</button>
                    <button type="button" onClick={() => lifecycle(row.id, "suspend")} className="rounded bg-amber-400 px-2 py-1 text-xs text-slate-950">Suspend</button>
                    <button type="button" onClick={() => lifecycle(row.id, "terminate")} className="rounded bg-rose-500 px-2 py-1 text-xs text-white">Terminate</button>
                  </div>
                </td>
              </tr>
            ))}
            {Array.from({ length: emptyRows }).map((_, index) => (
              <tr key={`empty-${index}`} className="table-empty-row">
                <td colSpan={6}>.</td>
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
