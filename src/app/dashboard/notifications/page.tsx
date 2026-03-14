"use client";
import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import ListingPanel from "@/components/ui/listing-panel";
import ListingToolbar from "@/components/ui/listing-toolbar";
import PaginationControls from "@/components/ui/pagination-controls";
import { toastError, toastSuccess } from "@/lib/client/toast";

type Rule = { id: string; name: string; rule_type: string; threshold_value: number | null; channel: string; status: string };

export default function NotificationsPage() {
  const PAGE_SIZE = 10;
  const defaultForm = () => ({
    name: "",
    rule_type: "usage_threshold",
    service_type: "voice",
    threshold_value: 100,
    channel: "email",
    status: "active",
  });
  const [rules, setRules] = useState<Rule[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState("all");
  const [form, setForm] = useState(defaultForm);

  async function load() {
    const res = await fetch("/api/v1/notifications/rules");
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to load notification rules";
      setError(message);
      toastError(message);
      return;
    }
    setRules(json.data || []);
  }
  useEffect(() => { load(); }, []);

  async function createRule(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/notifications/rules", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, threshold_value: Number(form.threshold_value) }) });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Rule create failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess("Notification rule added successfully");
    setForm(defaultForm());
    await load();
  }
  async function runAlerts() {
    setError(null);
    const res = await fetch("/api/v1/notifications/run", { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Alert run failed";
      setError(message);
      toastError(message);
      return;
    }
    toastSuccess(`Notifications sent: ${json.notifications_sent}`);
  }

  const filteredRows = rules.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      row.name.toLowerCase().includes(query) ||
      row.rule_type.toLowerCase().includes(query);
    const matchesChannel = channelFilter === "all" || row.channel === channelFilter;
    return matchesSearch && matchesChannel;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminShell title="Usage Alerts & Notifications">
      <div className="mb-4 flex gap-3">
        <button onClick={runAlerts} className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-slate-950">Run Alert Engine</button>
      </div>
      <form onSubmit={createRule} className="mb-6 grid gap-3 md:grid-cols-6">
        <input className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" placeholder="Rule name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.rule_type} onChange={(e) => setForm({ ...form, rule_type: e.target.value })}>
          <option value="usage_threshold">usage_threshold</option><option value="low_balance">low_balance</option><option value="payment_failed">payment_failed</option><option value="invoice_due">invoice_due</option>
        </select>
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.service_type} onChange={(e) => setForm({ ...form, service_type: e.target.value })}>
          <option value="voice">voice</option><option value="sms">sms</option><option value="data">data</option>
        </select>
        <input type="number" className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.threshold_value} onChange={(e) => setForm({ ...form, threshold_value: Number(e.target.value) })} />
        <select className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-white" value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>
          <option value="email">email</option><option value="sms">sms</option><option value="push">push</option><option value="webhook">webhook</option>
        </select>
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950">Add Rule</button>
      </form>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <ListingToolbar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search by rule name or type"
        filters={[
          {
            value: channelFilter,
            onChange: (value) => {
              setChannelFilter(value);
              setPage(1);
            },
            options: [
              { label: "All Channels", value: "all" },
              { label: "Email", value: "email" },
              { label: "SMS", value: "sms" },
              { label: "Push", value: "push" },
              { label: "Webhook", value: "webhook" },
            ],
          },
        ]}
        resultLabel={`${filteredRows.length} rules`}
      />
      <ListingPanel footer={<PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />}>
      <ul className="space-y-2 p-4">
        {pagedRows.map((r) => (
          <li key={r.id} className="rounded-lg border border-white/10 bg-slate-900/60 p-3 text-sm text-slate-100">
            {r.name} | {r.rule_type} | threshold: {r.threshold_value ?? "-"} | {r.channel} | {r.status}
          </li>
        ))}
      </ul>
      </ListingPanel>
    </AdminShell>
  );
}
