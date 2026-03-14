import Link from "next/link";
import type { SVGProps } from "react";
import AdminShell from "@/components/admin/admin-shell";
import {
  BellIcon,
  BoxIcon,
  ChartIcon,
  CreditCardIcon,
  CurrencyIcon,
  DatabaseIcon,
  DocumentIcon,
  LinkIcon,
  MegaphoneIcon,
  ReceiptIcon,
  ShieldIcon,
  SimIcon,
  SupportIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/ui/icons";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type IconComponent = (props: SVGProps<SVGSVGElement>) => JSX.Element;

type DayPoint = {
  key: string;
  label: string;
};

type SeriesRow = {
  created_at: string;
};

type AmountRow = {
  created_at: string;
  amount?: number | null;
  total_due?: number | null;
};

type StatCard = {
  key: string;
  label: string;
  value: number;
  href: string;
  icon: IconComponent;
  detail: string;
};

type SectionConfig = {
  title: string;
  caption: string;
  items: StatCard[];
};

type DonutSegment = {
  label: string;
  value: number;
  color: string;
  href?: string;
};

type ChartSeries = {
  label: string;
  values: number[];
  color: string;
};

async function getCount(supabase: any, table: string, tenantId: string) {
  const { count } = await supabase
    .from(table)
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId);
  return count ?? 0;
}

function buildLastNDays(n: number): DayPoint[] {
  const days: DayPoint[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.push({
      key: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    });
  }
  return days;
}

function countSeries(days: DayPoint[], rows: Array<SeriesRow>) {
  const map = new Map<string, number>();
  days.forEach((day) => map.set(day.key, 0));
  for (const row of rows) {
    const key = row.created_at.slice(0, 10);
    map.set(key, (map.get(key) || 0) + 1);
  }
  return days.map((day) => map.get(day.key) || 0);
}

function amountSeries(days: DayPoint[], rows: Array<AmountRow>, field: "amount" | "total_due") {
  const map = new Map<string, number>();
  days.forEach((day) => map.set(day.key, 0));
  for (const row of rows) {
    const key = row.created_at.slice(0, 10);
    map.set(key, Number((map.get(key) || 0) + Number(row[field] || 0)));
  }
  return days.map((day) => Number((map.get(day.key) || 0).toFixed(2)));
}

function polylinePoints(values: number[], width = 720, height = 220, padding = 18) {
  const max = Math.max(1, ...values);
  const innerWidth = width - padding * 2;
  const innerHeight = height - padding * 2;
  const step = values.length > 1 ? innerWidth / (values.length - 1) : innerWidth;

  return values
    .map((value, index) => {
      const x = padding + index * step;
      const y = padding + innerHeight - (value / max) * innerHeight;
      return `${Math.round(x)},${Math.round(y)}`;
    })
    .join(" ");
}

function areaPath(values: number[], width = 720, height = 220, padding = 18) {
  const points = polylinePoints(values, width, height, padding);
  if (!points) {
    return "";
  }

  const firstX = padding;
  const lastX = width - padding;
  const baseY = height - padding;
  return `M ${firstX} ${baseY} L ${points.replaceAll(",", " ").replaceAll(" ", " L ")} L ${lastX} ${baseY} Z`;
}

function formatCompact(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: value >= 1000 ? 1 : 0,
  }).format(value);
}

function formatPercent(value: number) {
  return `${Number.isFinite(value) ? value.toFixed(1) : "0.0"}%`;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function conicGradient(segments: DonutSegment[]) {
  const total = Math.max(1, segments.reduce((acc, segment) => acc + segment.value, 0));
  let cursor = 0;

  const gradient = segments
    .map((segment) => {
      const start = Number(((cursor / total) * 100).toFixed(2));
      cursor += segment.value;
      const end = Number(((cursor / total) * 100).toFixed(2));
      return `${segment.color} ${start}% ${end}%`;
    })
    .join(", ");

  return `conic-gradient(${gradient || "#18223c 0 100%"})`;
}

function statusCount(rows: Array<{ status?: string | null }>, allowed: string[]) {
  const normalized = new Set(allowed.map((value) => value.toLowerCase()));
  return rows.reduce((total, row) => {
    const value = String(row.status || "").toLowerCase();
    return total + (normalized.has(value) ? 1 : 0);
  }, 0);
}

function serviceMixSegments(rows: Array<{ service_type?: string | null }>) {
  const colors: Record<string, string> = {
    voice: "#38bdf8",
    sms: "#6366f1",
    data: "#22c55e",
  };

  const counts = new Map<string, number>();
  rows.forEach((row) => {
    const key = String(row.service_type || "other").toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
  });

  return ["voice", "sms", "data"]
    .map((key) => ({
      label: key.toUpperCase(),
      value: counts.get(key) || 0,
      color: colors[key],
      href: "/dashboard/usage",
    }))
    .filter((segment) => segment.value > 0);
}

function paymentMixSegments(rows: Array<{ status?: string | null }>) {
  const buckets = [
    { label: "Success", value: statusCount(rows, ["success", "paid", "completed", "posted"]), color: "#22c55e", href: "/dashboard/payments" },
    { label: "Pending", value: statusCount(rows, ["pending", "processing"]), color: "#f59e0b", href: "/dashboard/payments" },
    { label: "Failed", value: statusCount(rows, ["failed", "declined"]), color: "#fb7185", href: "/dashboard/payments" },
  ];

  return buckets.filter((bucket) => bucket.value > 0);
}

function SectionTitle({ title, caption }: { title: string; caption: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-[11px] uppercase tracking-[0.32em] text-cyan-300/70">{title}</p>
        <p className="mt-1 text-sm text-slate-400">{caption}</p>
      </div>
    </div>
  );
}

function KpiCard({ href, label, value, detail, icon: Icon }: StatCard) {
  return (
    <Link
      href={href}
      className="group relative overflow-hidden rounded-2xl border border-cyan-500/12 bg-[linear-gradient(180deg,rgba(12,20,42,0.92),rgba(8,14,30,0.98))] p-4 transition duration-300 hover:-translate-y-0.5 hover:border-cyan-400/25 hover:shadow-[0_24px_50px_rgba(3,13,34,0.5)]"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/35 to-transparent" />
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em] text-slate-500">{label}</p>
          <p className="mt-3 text-3xl font-semibold text-white">{value}</p>
          <p className="mt-2 text-sm text-slate-400">{detail}</p>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-400/10 bg-cyan-400/8 text-cyan-300 transition group-hover:scale-105 group-hover:border-cyan-300/20">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Link>
  );
}

function DonutPanel({
  title,
  subtitle,
  totalLabel,
  totalValue,
  segments,
}: {
  title: string;
  subtitle: string;
  totalLabel: string;
  totalValue: string;
  segments: DonutSegment[];
}) {
  const gradient = conicGradient(segments);

  return (
    <section className="relative overflow-hidden rounded-[28px] border border-cyan-500/10 bg-[linear-gradient(180deg,rgba(12,19,39,0.96),rgba(7,13,28,0.98))] p-5">
      <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/30 to-transparent" />
      <p className="text-[11px] uppercase tracking-[0.3em] text-cyan-300/70">{title}</p>
      <p className="mt-2 text-sm text-slate-400">{subtitle}</p>

      <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row sm:items-center">
        <div className="relative flex h-44 w-44 shrink-0 items-center justify-center rounded-full" style={{ backgroundImage: gradient }}>
          <div className="absolute inset-[18px] rounded-full border border-slate-800/80 bg-slate-950/95 shadow-[inset_0_0_30px_rgba(0,0,0,0.45)]" />
          <div className="relative text-center">
            <p className="text-[10px] uppercase tracking-[0.28em] text-slate-500">{totalLabel}</p>
            <p className="mt-2 text-3xl font-semibold text-white">{totalValue}</p>
          </div>
        </div>

        <div className="w-full space-y-3">
          {segments.length ? (
            segments.map((segment) =>
              segment.href ? (
                <Link
                  key={segment.label}
                  href={segment.href}
                  className="flex items-center justify-between rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-3 transition hover:border-cyan-400/20 hover:bg-cyan-400/[0.04]"
                >
                  <div className="flex items-center gap-3">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: segment.color }} />
                    <span className="text-sm text-slate-200">{segment.label}</span>
                  </div>
                  <span className="text-sm font-medium text-white">{segment.value}</span>
                </Link>
              ) : (
                <div
                  key={segment.label}
                  className="flex items-center justify-between rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: segment.color }} />
                    <span className="text-sm text-slate-200">{segment.label}</span>
                  </div>
                  <span className="text-sm font-medium text-white">{segment.value}</span>
                </div>
              )
            )
          ) : (
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-3 text-sm text-slate-400">
              No mix data available yet.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function TrendPanel({
  title,
  subtitle,
  days,
  series,
  footer,
}: {
  title: string;
  subtitle: string;
  days: DayPoint[];
  series: ChartSeries[];
  footer: string;
}) {
  const chartWidth = 760;
  const chartHeight = 240;
  const gridLines = [0.2, 0.4, 0.6, 0.8];
  const max = Math.max(1, ...series.flatMap((item) => item.values));
  const labelIndexes = [0, Math.floor((days.length - 1) / 2), days.length - 1];
  const firstSeries = series[0];

  return (
    <section className="relative overflow-hidden rounded-[28px] border border-cyan-500/10 bg-[linear-gradient(180deg,rgba(12,19,39,0.96),rgba(7,13,28,0.98))] p-5">
      <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/30 to-transparent" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.3em] text-cyan-300/70">{title}</p>
          <p className="mt-2 text-sm text-slate-400">{subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {series.map((item) => (
            <div key={item.label} className="rounded-full border border-white/5 bg-white/[0.03] px-3 py-1 text-xs text-slate-300">
              <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-3xl border border-white/5 bg-slate-950/70 p-4">
        <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="h-[240px] w-full">
          {gridLines.map((ratio) => {
            const y = Math.round(20 + (chartHeight - 40) * ratio);
            return <line key={ratio} x1="16" y1={y} x2={chartWidth - 16} y2={y} stroke="rgba(148,163,184,0.09)" strokeDasharray="6 6" />;
          })}

          {firstSeries ? (
            <path d={areaPath(firstSeries.values, chartWidth, chartHeight, 16)} fill="url(#chartAreaFill)" opacity="0.16" />
          ) : null}

          <defs>
            <linearGradient id="chartAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>
          </defs>

          {series.map((item) => (
            <polyline
              key={item.label}
              fill="none"
              stroke={item.color}
              strokeWidth="3"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polylinePoints(item.values, chartWidth, chartHeight, 16)}
            />
          ))}
        </svg>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          {labelIndexes.map((index) => (
            <span key={days[index].key}>{days[index].label}</span>
          ))}
        </div>
      </div>

      <p className="mt-4 text-sm text-slate-400">{footer}</p>
      <p className="mt-2 text-xs text-slate-500">Chart max: {formatCompact(max)}</p>
    </section>
  );
}

function SectionGrid({ title, caption, items }: SectionConfig) {
  return (
    <section className="rounded-[28px] border border-cyan-500/10 bg-[linear-gradient(180deg,rgba(12,19,39,0.96),rgba(7,13,28,0.98))] p-5">
      <SectionTitle title={title} caption={caption} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className="group rounded-2xl border border-white/5 bg-white/[0.02] p-4 transition duration-300 hover:-translate-y-0.5 hover:border-cyan-400/20 hover:bg-cyan-400/[0.04]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.24em] text-slate-500">{item.label}</p>
                <p className="mt-3 text-2xl font-semibold text-white">{item.value}</p>
                <p className="mt-2 text-sm text-slate-400">{item.detail}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-cyan-400/10 bg-cyan-400/8 text-cyan-300">
                <item.icon className="h-5 w-5" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function DashboardPage() {
  const { activeTenantId } = await getAuthContext();
  const supabase = await createSupabaseServerClient();
  const { data: tenant } = activeTenantId
    ? await supabase.from("tenants").select("id, name, code").eq("id", activeTenantId).maybeSingle()
    : { data: null as { id?: string; name?: string | null; code?: string | null } | null };

  const stats = activeTenantId
    ? await (async () => {
        const [
          customers,
          accounts,
          products,
          plans,
          subscriptions,
          cdrs,
          invoices,
          payments,
          taxRules,
          fraudAlerts,
          assuranceChecks,
          settlements,
          auditLogs,
          partners,
          tickets,
          notifications,
          wallets,
          promotions,
          exchangeRates,
          creditProfiles,
          dunningCases,
          revenueRecognition,
          inventoryItems,
        ] = await Promise.all([
          getCount(supabase, "customers", activeTenantId),
          getCount(supabase, "accounts", activeTenantId),
          getCount(supabase, "products", activeTenantId),
          getCount(supabase, "plans", activeTenantId),
          getCount(supabase, "subscriptions", activeTenantId),
          getCount(supabase, "cdrs", activeTenantId),
          getCount(supabase, "invoices", activeTenantId),
          getCount(supabase, "payments", activeTenantId),
          getCount(supabase, "tax_rules", activeTenantId),
          getCount(supabase, "fraud_alerts", activeTenantId),
          getCount(supabase, "revenue_assurance_checks", activeTenantId),
          getCount(supabase, "settlements", activeTenantId),
          getCount(supabase, "audit_logs", activeTenantId),
          getCount(supabase, "partners", activeTenantId),
          getCount(supabase, "support_tickets", activeTenantId),
          getCount(supabase, "notifications", activeTenantId),
          getCount(supabase, "wallet_accounts", activeTenantId),
          getCount(supabase, "promotions", activeTenantId),
          getCount(supabase, "exchange_rates", activeTenantId),
          getCount(supabase, "credit_profiles", activeTenantId),
          getCount(supabase, "dunning_cases", activeTenantId),
          getCount(supabase, "revenue_recognition_entries", activeTenantId),
          getCount(supabase, "sim_inventory", activeTenantId),
        ]);

        return {
          customers,
          accounts,
          products,
          plans,
          subscriptions,
          cdrs,
          invoices,
          payments,
          taxRules,
          fraudAlerts,
          assuranceChecks,
          settlements,
          auditLogs,
          partners,
          tickets,
          notifications,
          wallets,
          promotions,
          exchangeRates,
          creditProfiles,
          dunningCases,
          revenueRecognition,
          inventoryItems,
        };
      })()
    : {
        customers: 0,
        accounts: 0,
        products: 0,
        plans: 0,
        subscriptions: 0,
        cdrs: 0,
        invoices: 0,
        payments: 0,
        taxRules: 0,
        fraudAlerts: 0,
        assuranceChecks: 0,
        settlements: 0,
        auditLogs: 0,
        partners: 0,
        tickets: 0,
        notifications: 0,
        wallets: 0,
        promotions: 0,
        exchangeRates: 0,
        creditProfiles: 0,
        dunningCases: 0,
        revenueRecognition: 0,
        inventoryItems: 0,
      };

  const days = buildLastNDays(21);

  const [cdrRows, invoiceRows, paymentRows, ticketRows, accountTypeRows] = activeTenantId
    ? await Promise.all([
        supabase
          .from("cdrs")
          .select("created_at,service_type")
          .eq("tenant_id", activeTenantId)
          .order("created_at", { ascending: true }),
        supabase
          .from("invoices")
          .select("created_at,total_due")
          .eq("tenant_id", activeTenantId)
          .order("created_at", { ascending: true }),
        supabase
          .from("payments")
          .select("created_at,status,amount")
          .eq("tenant_id", activeTenantId)
          .order("created_at", { ascending: true }),
        supabase
          .from("support_tickets")
          .select("created_at,status")
          .eq("tenant_id", activeTenantId)
          .order("created_at", { ascending: true }),
        supabase.from("accounts").select("account_type").eq("tenant_id", activeTenantId),
      ])
    : [
        { data: [] as Array<{ created_at: string; service_type?: string | null }> },
        { data: [] as Array<{ created_at: string; total_due?: number | null }> },
        { data: [] as Array<{ created_at: string; status?: string | null; amount?: number | null }> },
        { data: [] as Array<{ created_at: string; status?: string | null }> },
        { data: [] as Array<{ account_type?: string | null }> },
      ];

  const cdrList = (cdrRows.data || []) as Array<{ created_at: string; service_type?: string | null }>;
  const invoiceList = (invoiceRows.data || []) as Array<{ created_at: string; total_due?: number | null }>;
  const paymentList = (paymentRows.data || []) as Array<{ created_at: string; status?: string | null; amount?: number | null }>;
  const ticketList = (ticketRows.data || []) as Array<{ created_at: string; status?: string | null }>;

  const cdrVolumeSeries = countSeries(days, cdrList);
  const invoiceCountSeries = countSeries(days, invoiceList);
  const paymentCountSeries = countSeries(days, paymentList);
  const ticketSeries = countSeries(days, ticketList);
  const invoiceAmountSeries = amountSeries(days, invoiceList, "total_due");
  const paymentAmountSeries = amountSeries(days, paymentList, "amount");

  const successPayments = statusCount(paymentList, ["success", "paid", "completed", "posted"]);
  const pendingPayments = statusCount(paymentList, ["pending", "processing"]);
  const failedPayments = statusCount(paymentList, ["failed", "declined"]);
  const paymentSuccessRate = stats.payments ? (successPayments / stats.payments) * 100 : 0;

  const totalInvoiceValue = invoiceList.reduce((total, row) => total + Number(row.total_due || 0), 0);
  const totalPaymentValue = paymentList.reduce((total, row) => total + Number(row.amount || 0), 0);
  const collectionRate = totalInvoiceValue ? (totalPaymentValue / totalInvoiceValue) * 100 : 0;

  const totalRecords = Object.values(stats).reduce((total, value) => total + value, 0);
  const attentionQueue = stats.fraudAlerts + stats.dunningCases + stats.tickets;
  const accountMix = new Map<string, number>();
  ((accountTypeRows.data || []) as Array<{ account_type?: string | null }>).forEach((row) => {
    const key = row.account_type || "unknown";
    accountMix.set(key, (accountMix.get(key) || 0) + 1);
  });
  const prepaidAccounts = accountMix.get("prepaid") || 0;
  const postpaidAccounts = accountMix.get("postpaid") || 0;

  const serviceMix = serviceMixSegments(cdrList);
  const paymentMix = paymentMixSegments(paymentList);
  const groupSegments: DonutSegment[] = [
    {
      label: "Core Ops",
      value: stats.customers + stats.accounts + stats.subscriptions + stats.tickets,
      color: "#38bdf8",
    },
    {
      label: "Commercial",
      value:
        stats.products +
        stats.plans +
        stats.promotions +
        stats.wallets +
        stats.creditProfiles +
        stats.taxRules +
        stats.exchangeRates,
      color: "#6366f1",
    },
    {
      label: "Billing",
      value: stats.cdrs + stats.invoices + stats.payments + stats.dunningCases + stats.revenueRecognition,
      color: "#22c55e",
    },
    {
      label: "Control",
      value:
        stats.fraudAlerts +
        stats.assuranceChecks +
        stats.settlements +
        stats.auditLogs +
        stats.partners +
        stats.notifications +
        stats.inventoryItems,
      color: "#f59e0b",
    },
  ].filter((segment) => segment.value > 0);

  const topCards: StatCard[] = [
    {
      key: "customers",
      label: "Customers",
      value: stats.customers,
      href: "/dashboard/customers",
      icon: UsersIcon,
      detail: "Subscriber and enterprise profiles under management",
    },
    {
      key: "subscriptions",
      label: "Subscriptions",
      value: stats.subscriptions,
      href: "/dashboard/subscriptions",
      icon: SimIcon,
      detail: "Active lifecycle objects across voice, SMS, and data",
    },
    {
      key: "invoices",
      label: "Invoices",
      value: stats.invoices,
      href: "/dashboard/invoices",
      icon: DocumentIcon,
      detail: `${formatCurrency(totalInvoiceValue)} issued across the tenant`,
    },
    {
      key: "payments",
      label: "Payment Success",
      value: Number(formatPercent(paymentSuccessRate).replace("%", "")),
      href: "/dashboard/payments",
      icon: CreditCardIcon,
      detail: `${successPayments} successful, ${failedPayments} failed, ${pendingPayments} pending`,
    },
  ];

  const sections: SectionConfig[] = [
    {
      title: "Core Operations",
      caption: "Customer onboarding, account structure, subscription lifecycle, and support service desk.",
      items: [
        { key: "customers", label: "Customers", value: stats.customers, href: "/dashboard/customers", icon: UsersIcon, detail: "Profiles and lifecycle states" },
        { key: "accounts", label: "Accounts", value: stats.accounts, href: "/dashboard/accounts", icon: WalletIcon, detail: `${prepaidAccounts} prepaid / ${postpaidAccounts} postpaid` },
        { key: "subscriptions", label: "Subscriptions", value: stats.subscriptions, href: "/dashboard/subscriptions", icon: SimIcon, detail: "MSISDN and plan assignments" },
        { key: "tickets", label: "Support Tickets", value: stats.tickets, href: "/dashboard/support", icon: SupportIcon, detail: "Agent workload and issue handling" },
      ],
    },
    {
      title: "Commercial Stack",
      caption: "Catalog management, campaigns, wallets, credit, tax, and currency configuration.",
      items: [
        { key: "products", label: "Products", value: stats.products, href: "/dashboard/catalog", icon: BoxIcon, detail: "Commercial offer building blocks" },
        { key: "plans", label: "Plans", value: stats.plans, href: "/dashboard/catalog", icon: ReceiptIcon, detail: "Billable service plans and bundles" },
        { key: "promotions", label: "Promotions", value: stats.promotions, href: "/dashboard/campaigns", icon: MegaphoneIcon, detail: "Discount and offer inventory" },
        { key: "wallets", label: "Prepaid Wallets", value: stats.wallets, href: "/dashboard/prepaid", icon: CreditCardIcon, detail: "Real-time balance accounts" },
        { key: "creditProfiles", label: "Credit Profiles", value: stats.creditProfiles, href: "/dashboard/credit", icon: WalletIcon, detail: "Postpaid limits and risk tiers" },
        { key: "taxRules", label: "Tax Rules", value: stats.taxRules, href: "/dashboard/tax", icon: ReceiptIcon, detail: "Jurisdictional rating rules" },
        { key: "exchangeRates", label: "Exchange Rates", value: stats.exchangeRates, href: "/dashboard/currency", icon: CurrencyIcon, detail: "Multi-currency conversion setup" },
      ],
    },
    {
      title: "Billing & Revenue",
      caption: "Usage processing, invoice production, collections, dunning, and revenue recognition.",
      items: [
        { key: "cdrs", label: "Usage CDRs", value: stats.cdrs, href: "/dashboard/usage", icon: DatabaseIcon, detail: "Network usage loaded for charging" },
        { key: "invoices", label: "Invoices", value: stats.invoices, href: "/dashboard/invoices", icon: DocumentIcon, detail: "Billing outputs ready for collection" },
        { key: "payments", label: "Payments", value: stats.payments, href: "/dashboard/payments", icon: CreditCardIcon, detail: `${formatCurrency(totalPaymentValue)} collected so far` },
        { key: "dunningCases", label: "AR / Dunning", value: stats.dunningCases, href: "/dashboard/ar", icon: ReceiptIcon, detail: "Overdue recovery workflows" },
        { key: "revenueRecognition", label: "Revenue Recognition", value: stats.revenueRecognition, href: "/dashboard/revenue", icon: ChartIcon, detail: "Finance posting entries" },
      ],
    },
    {
      title: "Control & Ecosystem",
      caption: "Fraud, assurance, settlements, auditability, partners, alerts, and SIM inventory.",
      items: [
        { key: "fraudAlerts", label: "Fraud Alerts", value: stats.fraudAlerts, href: "/dashboard/fraud", icon: ShieldIcon, detail: "Triggered monitoring exceptions" },
        { key: "assuranceChecks", label: "Assurance Checks", value: stats.assuranceChecks, href: "/dashboard/assurance", icon: ChartIcon, detail: "Revenue leakage validation runs" },
        { key: "settlements", label: "Settlements", value: stats.settlements, href: "/dashboard/settlements", icon: ReceiptIcon, detail: "Carrier interconnect reconciliation" },
        { key: "auditLogs", label: "Audit Logs", value: stats.auditLogs, href: "/dashboard/audit", icon: DocumentIcon, detail: "Operational audit trail depth" },
        { key: "partners", label: "Partners", value: stats.partners, href: "/dashboard/partners", icon: LinkIcon, detail: "External carrier and partner records" },
        { key: "notifications", label: "Notifications", value: stats.notifications, href: "/dashboard/notifications", icon: BellIcon, detail: "Usage, payment, and operational alerts" },
        { key: "inventoryItems", label: "SIM Inventory", value: stats.inventoryItems, href: "/dashboard/inventory", icon: SimIcon, detail: "Provisionable SIM stock in pool" },
      ],
    },
  ];

  return (
    <AdminShell title="Operations Dashboard">
      <div className="space-y-6">
        <section className="relative overflow-hidden rounded-[30px] border border-cyan-500/10 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.16),transparent_28%),linear-gradient(180deg,rgba(12,19,39,0.98),rgba(7,13,28,0.98))] p-6">
          <div className="absolute -right-16 top-0 h-48 w-48 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="absolute bottom-0 left-10 h-28 w-28 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-3xl">
              <p className="text-[11px] uppercase tracking-[0.34em] text-cyan-300/75">Tenant overview</p>
              <h2 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">CloudRevenue BSS command center</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
                One view for subscriber operations, billing throughput, collections, and control functions. Every metric below links to the working module, so the overview doubles as the operator’s launch surface.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 xl:min-w-[520px]">
              <div className="rounded-2xl border border-white/6 bg-white/[0.03] p-4">
                <p className="text-[11px] uppercase tracking-[0.28em] text-slate-500">Tenant</p>
                <p className="mt-3 text-2xl font-semibold text-cyan-300">{tenant?.name || tenant?.code || "Not mapped"}</p>
                <p className="mt-2 break-all text-xs text-slate-400">{tenant?.code ? `${tenant.code} · ` : ""}{activeTenantId ?? "No tenant id"}</p>
              </div>
              <div className="rounded-2xl border border-white/6 bg-white/[0.03] p-4">
                <p className="text-[11px] uppercase tracking-[0.28em] text-slate-500">Managed records</p>
                <p className="mt-3 text-3xl font-semibold text-white">{formatCompact(totalRecords)}</p>
              </div>
              <div className="rounded-2xl border border-white/6 bg-white/[0.03] p-4">
                <p className="text-[11px] uppercase tracking-[0.28em] text-slate-500">Attention queue</p>
                <p className="mt-3 text-3xl font-semibold text-white">{attentionQueue}</p>
                <p className="mt-2 text-sm text-slate-400">Fraud, dunning, and support backlog</p>
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-4">
            {topCards.map(({ key, ...card }) => (
              <KpiCard
                key={key}
                {...card}
                value={key === "payments" ? Number(formatPercent(paymentSuccessRate).replace("%", "")) : card.value}
              />
            ))}
          </div>
        </section>

        <div className="grid gap-6 2xl:grid-cols-[1.2fr_0.8fr]">
          <div className="grid gap-6">
            <TrendPanel
              title="Operational throughput"
              subtitle="Daily activity across usage ingestion, invoice production, payment traffic, and support demand."
              days={days}
              series={[
                { label: "Usage CDRs", values: cdrVolumeSeries, color: "#38bdf8" },
                { label: "Invoices", values: invoiceCountSeries, color: "#6366f1" },
                { label: "Payments", values: paymentCountSeries, color: "#22c55e" },
                { label: "Support", values: ticketSeries, color: "#f59e0b" },
              ]}
              footer="Use this panel to spot shifts in network activity, billing cadence, and service load over the last 21 days."
            />

            <TrendPanel
              title="Revenue flow"
              subtitle="Daily billed value compared against payment collections across the same time window."
              days={days}
              series={[
                { label: "Billed", values: invoiceAmountSeries, color: "#60a5fa" },
                { label: "Collected", values: paymentAmountSeries, color: "#34d399" },
              ]}
              footer={`Collection rate is currently ${formatPercent(collectionRate)} with ${formatCurrency(totalInvoiceValue)} billed and ${formatCurrency(totalPaymentValue)} collected.`}
            />
          </div>

          <div className="grid gap-6">
            <DonutPanel
              title="Module distribution"
              subtitle="How the active tenant footprint is distributed across operational layers."
              totalLabel="Tracked objects"
              totalValue={formatCompact(totalRecords)}
              segments={groupSegments}
            />

            <DonutPanel
              title="Usage service mix"
              subtitle="Share of service events by telecom service family."
              totalLabel="Usage events"
              totalValue={formatCompact(stats.cdrs)}
              segments={serviceMix}
            />

            <DonutPanel
              title="Payment status mix"
              subtitle="Collection health split by recorded payment status."
              totalLabel="Payments"
              totalValue={String(stats.payments)}
              segments={paymentMix}
            />
          </div>
        </div>

        {sections.map((section) => (
          <SectionGrid key={section.title} {...section} />
        ))}
      </div>
    </AdminShell>
  );
}
