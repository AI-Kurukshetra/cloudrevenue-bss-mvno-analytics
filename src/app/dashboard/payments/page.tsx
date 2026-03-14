"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Invoice = { id: string; invoice_number: string; total_due: number; currency: string; status: string };
type Payment = {
  id: string;
  invoice_id: string | null;
  amount: number;
  currency: string;
  status: string;
  retry_count: number;
  invoices?: { invoice_number: string; total_due: number };
};

export default function PaymentsPage() {
  const PAGE_SIZE = 12;
  const defaultForm = (invoiceId = "", amount = 0) => ({
    invoice_id: invoiceId,
    amount,
    payment_method: "card",
    provider: "manual",
  });
  const [payments, setPayments] = useState<Payment[]>([]);
  const [page, setPage] = useState(1);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState(defaultForm());

  async function load() {
    const [invRes, payRes] = await Promise.all([fetch("/api/v1/invoices"), fetch("/api/v1/payments")]);
    const invJson = await invRes.json();
    const payJson = await payRes.json();
    if (!invRes.ok) {
      const message = invJson.error || "Failed to load invoices";
      setError(message);
      toastError(message);
      return;
    }
    if (!payRes.ok) {
      const message = payJson.error || "Failed to load payments";
      setError(message);
      toastError(message);
      return;
    }
    const openInvoices = (invJson.data || []).filter((i: Invoice) => i.status !== "paid");
    setInvoices(openInvoices);
    setPayments(payJson.data || []);
    if (!form.invoice_id && openInvoices[0]) {
      setForm(defaultForm(openInvoices[0].id, Number(openInvoices[0].total_due)));
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createPayment(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Payment failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Payment recorded successfully");
    const firstOpenInvoice = invoices.find((invoice) => invoice.status !== "paid");
    setForm(defaultForm(firstOpenInvoice?.id || "", Number(firstOpenInvoice?.total_due || 0)));
    await load();
  }

  async function retryPayment(paymentId: string) {
    setError(null);
    const res = await fetch("/api/v1/payments/retry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payment_id: paymentId }),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Retry failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Payment retry completed");
    await load();
  }

  const filteredRows = payments.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.id.toLowerCase().includes(query) ||
      (row.invoices?.invoice_number || "").toLowerCase().includes(query);
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emptyRows = Math.max(0, PAGE_SIZE - pagedRows.length);

  return (
    <AdminShell title="Payments & Collections">
      <div className="flex min-h-[calc(100vh-220px)] flex-col gap-5">
      <form onSubmit={createPayment} className="mb-6 grid gap-3 md:grid-cols-4">
        <select
          className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white"
          value={form.invoice_id}
          onChange={(e) => {
            const invoice = invoices.find((i) => i.id === e.target.value);
            setForm({
              ...form,
              invoice_id: e.target.value,
              amount: invoice ? Number(invoice.total_due) : form.amount,
            });
          }}
        >
          {invoices.map((i) => (
            <option key={i.id} value={i.id}>
              {i.invoice_number} - {i.total_due} {i.currency}
            </option>
          ))}
        </select>
        <input
          type="number"
          className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white"
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
        />
        <input
          className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white"
          value={form.payment_method}
          onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
          placeholder="Method"
        />
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400">
          Record Payment
        </button>
      </form>
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}

      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by payment id or invoice"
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
              { label: "Success", value: "success" },
              { label: "Failed", value: "failed" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} payments`}
      />

      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
        <div className="overflow-x-auto">
        <table className="listing-table">
          <thead className="text-left text-slate-300">
            <tr>
              <th className="px-3 py-2">Payment ID</th>
              <th className="px-3 py-2">Invoice</th>
              <th className="px-3 py-2">Amount</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Retries</th>
              <th className="px-3 py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((p) => (
              <tr key={p.id} className="text-slate-100">
                <td className="px-3 py-2">{p.id.slice(0, 8)}...</td>
                <td className="px-3 py-2">{p.invoices?.invoice_number || "-"}</td>
                <td className="px-3 py-2">
                  {p.amount} {p.currency}
                </td>
                <td className="px-3 py-2">{p.status}</td>
                <td className="px-3 py-2">{p.retry_count}</td>
                <td className="px-3 py-2">
                  {p.status === "failed" ? (
                    <button
                      onClick={() => retryPayment(p.id)}
                      className="rounded bg-amber-400 px-2 py-1 text-xs font-medium text-slate-900"
                    >
                      Retry
                    </button>
                  ) : (
                    "-"
                  )}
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
