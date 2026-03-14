"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Customer = {
  id: string;
  customer_number: string;
  customer_type: "individual" | "business";
  full_name: string | null;
  business_name: string | null;
  email: string | null;
  phone: string | null;
  status: string;
};

export default function CustomersPage() {
  const PAGE_SIZE = 12;
  const [rows, setRows] = useState<Customer[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState({
    customer_type: "individual",
    full_name: "",
    business_name: "",
    email: "",
    phone: "",
  });

  async function load() {
    setLoading(true);
    setError(null);
    const res = await fetch("/api/v1/customers");
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      const message = json.error || "Failed to load customers";
      setError(message);
      toastError(message);
      return;
    }
    setRows(json.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createCustomer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/v1/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      const message = json.error || "Failed to create customer";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Customer added successfully");
    setForm({ customer_type: "individual", full_name: "", business_name: "", email: "", phone: "" });
    setPage(1);
    load();
  }

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.customer_number.toLowerCase().includes(query) ||
      (row.full_name || "").toLowerCase().includes(query) ||
      (row.business_name || "").toLowerCase().includes(query) ||
      (row.email || "").toLowerCase().includes(query) ||
      (row.phone || "").toLowerCase().includes(query);
    const matchesType = typeFilter === "all" || row.customer_type === typeFilter;
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emptyRows = Math.max(0, PAGE_SIZE - pagedRows.length);

  return (
    <AdminShell title="Customer Management">
      <div className="flex min-h-[calc(100vh-220px)] flex-col gap-5">
        <form onSubmit={createCustomer} className="grid gap-3 xl:grid-cols-[1.1fr_1.1fr_1.1fr_1fr_1fr_180px]">
          <select
            className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white"
            value={form.customer_type}
            onChange={(e) =>
              setForm((current) => ({
                ...current,
                customer_type: e.target.value,
                full_name: e.target.value === "business" ? "" : current.full_name,
                business_name: e.target.value === "individual" ? "" : current.business_name,
              }))
            }
          >
            <option value="individual">Individual</option>
            <option value="business">Business</option>
          </select>
          <input
            className={`rounded-lg border px-3 py-2 text-white transition ${
              form.customer_type === "individual"
                ? "border-cyan-400/35 bg-slate-900/90"
                : "border-white/20 bg-slate-900/65"
            }`}
            placeholder="Full name"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            required={form.customer_type === "individual"}
          />
          <input
            className={`rounded-lg border px-3 py-2 text-white transition ${
              form.customer_type === "business"
                ? "border-cyan-400/35 bg-slate-900/90"
                : "border-white/20 bg-slate-900/65"
            }`}
            placeholder="Business name"
            value={form.business_name}
            onChange={(e) => setForm({ ...form, business_name: e.target.value })}
            required={form.customer_type === "business"}
          />
          <input
            className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <input
            className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white"
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <button
            disabled={submitting}
            className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Adding..." : "Add Customer"}
          </button>
        </form>

        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        {loading ? <p className="text-slate-300">Loading...</p> : null}

        <ListingToolbar
          searchValue={search}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          searchPlaceholder="Search by customer number, name, email, or phone"
          filters={[
            {
              value: typeFilter,
              onChange: (value) => {
                setTypeFilter(value);
                setPage(1);
              },
              options: [
                { label: "All Types", value: "all" },
                { label: "Individual", value: "individual" },
                { label: "Business", value: "business" },
              ],
            },
            {
              value: statusFilter,
              onChange: (value) => {
                setStatusFilter(value);
                setPage(1);
              },
              options: [
                { label: "All Statuses", value: "all" },
                { label: "Active", value: "active" },
                { label: "Inactive", value: "inactive" },
              ],
            },
          ]}
          resultLabel={`${filteredRows.length} customers`}
        />

        <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="min-w-full table-fixed text-sm">
              <thead className="sticky top-0 z-10 text-left text-slate-300 backdrop-blur">
                <tr className="bg-slate-950/96">
                  <th className="w-[28%] px-4 py-3">Number</th>
                  <th className="w-[16%] px-4 py-3">Type</th>
                  <th className="w-[26%] px-4 py-3">Name</th>
                  <th className="w-[22%] px-4 py-3">Email</th>
                  <th className="w-[8%] px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {pagedRows.map((row) => (
                  <tr key={row.id} className="border-t border-white/10 text-slate-100">
                    <td className="px-4 py-3.5">{row.customer_number}</td>
                    <td className="px-4 py-3.5 uppercase">{row.customer_type}</td>
                    <td className="px-4 py-3.5">{row.full_name || row.business_name || "-"}</td>
                    <td className="px-4 py-3.5">{row.email || "-"}</td>
                    <td className="px-4 py-3.5">{row.status}</td>
                  </tr>
                ))}
                {Array.from({ length: emptyRows }).map((_, index) => (
                  <tr key={`empty-${index}`} className="border-t border-white/5 text-transparent">
                    <td className="px-4 py-3.5">.</td>
                    <td className="px-4 py-3.5">.</td>
                    <td className="px-4 py-3.5">.</td>
                    <td className="px-4 py-3.5">.</td>
                    <td className="px-4 py-3.5">.</td>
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
