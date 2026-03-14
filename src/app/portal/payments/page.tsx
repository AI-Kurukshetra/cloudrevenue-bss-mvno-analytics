"use client";

import { useEffect, useState } from "react";
import PortalShell from "@/components/admin/portal-shell";

type Invoice = { id: string; invoice_number: string; total_due: number; currency: string; status: string };
type Payment = { id: string; amount: number; currency: string; status: string; invoices?: { invoice_number: string } };

export default function PortalPaymentsPage() {
  const defaultForm = (invoiceId = "", amount = 0) => ({ invoice_id: invoiceId, amount });
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(defaultForm());

  async function load() {
    const [invRes, payRes] = await Promise.all([fetch("/api/v1/invoices"), fetch("/api/v1/payments")]);
    const invJson = await invRes.json();
    const payJson = await payRes.json();
    if (!invRes.ok) return setError(invJson.error || "Failed to load invoices");
    if (!payRes.ok) return setError(payJson.error || "Failed to load payments");
    const open = (invJson.data || []).filter((i: Invoice) => i.status !== "paid");
    setInvoices(open);
    setPayments(payJson.data || []);
    if (!form.invoice_id && open[0]) setForm(defaultForm(open[0].id, Number(open[0].total_due)));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, payment_method: "card", provider: "manual" }),
    });
    const json = await res.json();
    if (!res.ok) return setError(json.error || "Payment failed");
    const nextOpenInvoice = invoices.find((invoice) => invoice.status !== "paid");
    setForm(defaultForm(nextOpenInvoice?.id || "", Number(nextOpenInvoice?.total_due || 0)));
    await load();
  }

  return (
    <PortalShell title="My Payments">
      <form onSubmit={pay} className="mb-6 grid gap-3 md:grid-cols-3">
        <select
          className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white"
          value={form.invoice_id}
          onChange={(e) => {
            const inv = invoices.find((x) => x.id === e.target.value);
            setForm({ invoice_id: e.target.value, amount: inv ? Number(inv.total_due) : form.amount });
          }}
        >
          {invoices.map((i) => (
            <option key={i.id} value={i.id}>
              {i.invoice_number} - {i.total_due} {i.currency}
            </option>
          ))}
        </select>
        <input
          className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white"
          type="number"
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
        />
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400">
          Pay Now
        </button>
      </form>
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <div className="space-y-3">
        {payments.map((p) => (
          <div key={p.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
            <p className="text-sm text-slate-300">{p.invoices?.invoice_number || "Direct payment"}</p>
            <p className="mt-1 text-lg font-semibold text-white">
              {p.amount} {p.currency}
            </p>
            <p className="text-sm text-slate-300">Status: {p.status}</p>
          </div>
        ))}
      </div>
    </PortalShell>
  );
}
