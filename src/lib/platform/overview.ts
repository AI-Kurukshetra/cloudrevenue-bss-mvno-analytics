import { addonModules, competitiveLandscape, goToMarketNotes, manualMetricBenchmarks, monetizationStrategies, mvpScopeNotes, platformTiers, professionalServices } from "@/lib/platform/business-model";

function round(value: number, digits = 2) {
  return Number(value.toFixed(digits));
}

function safePercent(numerator: number, denominator: number) {
  if (!denominator) return 0;
  return round((numerator / denominator) * 100, 2);
}

function average(values: number[]) {
  if (!values.length) return 0;
  return round(values.reduce((sum, value) => sum + value, 0) / values.length, 2);
}

export async function buildPlatformOverview(supabase: any, tenantId: string) {
  const [
    subscriptionsRes,
    invoicesRes,
    paymentsRes,
    assuranceRes,
    fraudRes,
    supportRes,
    settlementsRes,
  ] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("id,status,plans(recurring_fee)")
      .eq("tenant_id", tenantId),
    supabase
      .from("invoices")
      .select("id,total_due,status,created_at")
      .eq("tenant_id", tenantId),
    supabase
      .from("payments")
      .select("id,amount,status,created_at")
      .eq("tenant_id", tenantId),
    supabase
      .from("revenue_assurance_checks")
      .select("id,status,expected_amount,variance_amount")
      .eq("tenant_id", tenantId),
    supabase
      .from("fraud_alerts")
      .select("id,status,severity")
      .eq("tenant_id", tenantId),
    supabase
      .from("support_tickets")
      .select("id,status,created_at,updated_at")
      .eq("tenant_id", tenantId),
    supabase
      .from("settlements")
      .select("id,total_amount,status")
      .eq("tenant_id", tenantId),
  ]);

  const subscriptions = subscriptionsRes.data || [];
  const invoices = invoicesRes.data || [];
  const payments = paymentsRes.data || [];
  const assuranceChecks = assuranceRes.data || [];
  const fraudAlerts = fraudRes.data || [];
  const supportTickets = supportRes.data || [];
  const settlements = settlementsRes.data || [];

  const activeSubscriptions = subscriptions.filter((row: any) => row.status === "active").length;
  const terminatedSubscriptions = subscriptions.filter((row: any) => row.status === "terminated").length;
  const monthlyRecurringRevenue = round(
    subscriptions
      .filter((row: any) => row.status === "active")
      .reduce((sum: number, row: any) => sum + Number(row.plans?.recurring_fee || 0), 0)
  );
  const invoiceRevenue = round(invoices.reduce((sum: number, row: any) => sum + Number(row.total_due || 0), 0));
  const paidPayments = payments.filter((row: any) => row.status === "success");
  const successfulPaymentValue = round(paidPayments.reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0));

  const okChecks = assuranceChecks.filter((row: any) => row.status === "ok").length;
  const expectedRevenue = assuranceChecks.reduce((sum: number, row: any) => sum + Number(row.expected_amount || 0), 0);
  const leakageVariance = assuranceChecks.reduce((sum: number, row: any) => sum + Math.abs(Number(row.variance_amount || 0)), 0);
  const revenueLeakagePrevention = expectedRevenue
    ? round(Math.max(0, 100 - (leakageVariance / expectedRevenue) * 100))
    : 100;

  const resolvedSupportHours = supportTickets
    .filter((row: any) => row.status === "resolved" || row.status === "closed")
    .map((row: any) => {
      const created = new Date(row.created_at).getTime();
      const updated = new Date(row.updated_at).getTime();
      return Math.max(0, (updated - created) / (1000 * 60 * 60));
    });

  const fraudActioned = fraudAlerts.filter((row: any) => row.status === "investigating" || row.status === "closed").length;
  const highRiskFraud = fraudAlerts.filter((row: any) => row.severity === "high" || row.severity === "critical").length;
  const settlementTransactionVolume = round(
    settlements.reduce((sum: number, row: any) => sum + Number(row.total_amount || 0), 0)
  );

  const metrics = [
    {
      code: "mrr",
      name: "Monthly Recurring Revenue",
      value: monthlyRecurringRevenue,
      unit: "USD",
      source: "derived",
      status: "covered",
    },
    {
      code: "cac",
      name: "Customer Acquisition Cost",
      value: manualMetricBenchmarks.cac.value,
      unit: manualMetricBenchmarks.cac.unit,
      source: manualMetricBenchmarks.cac.source,
      status: "manual",
    },
    {
      code: "churn_rate",
      name: "Churn Rate",
      value: safePercent(terminatedSubscriptions, subscriptions.length),
      unit: "%",
      source: "derived",
      status: "covered",
    },
    {
      code: "arpu",
      name: "Revenue Per User",
      value: activeSubscriptions ? round(invoiceRevenue / activeSubscriptions) : 0,
      unit: "USD",
      source: "derived",
      status: "covered",
    },
    {
      code: "billing_accuracy_rate",
      name: "Billing Accuracy Rate",
      value: assuranceChecks.length ? safePercent(okChecks, assuranceChecks.length) : 100,
      unit: "%",
      source: "derived",
      status: "covered",
    },
    {
      code: "payment_success_rate",
      name: "Payment Success Rate",
      value: safePercent(paidPayments.length, payments.length),
      unit: "%",
      source: "derived",
      status: "covered",
    },
    {
      code: "time_to_market_days",
      name: "Time to Market for New Services",
      value: manualMetricBenchmarks.time_to_market_days.value,
      unit: manualMetricBenchmarks.time_to_market_days.unit,
      source: manualMetricBenchmarks.time_to_market_days.source,
      status: "manual",
    },
    {
      code: "api_response_ms",
      name: "API Response Times",
      value: manualMetricBenchmarks.api_response_ms.value,
      unit: manualMetricBenchmarks.api_response_ms.unit,
      source: manualMetricBenchmarks.api_response_ms.source,
      status: "partial",
    },
    {
      code: "system_uptime",
      name: "System Uptime",
      value: manualMetricBenchmarks.system_uptime.value,
      unit: manualMetricBenchmarks.system_uptime.unit,
      source: manualMetricBenchmarks.system_uptime.source,
      status: "partial",
    },
    {
      code: "support_resolution_hours",
      name: "Support Ticket Resolution Time",
      value: average(resolvedSupportHours),
      unit: "hours",
      source: "derived",
      status: "covered",
    },
    {
      code: "revenue_leakage_prevention",
      name: "Revenue Leakage Prevention",
      value: revenueLeakagePrevention,
      unit: "%",
      source: "derived",
      status: "covered",
    },
    {
      code: "fraud_detection_rate",
      name: "Fraud Detection Rate",
      value: fraudAlerts.length ? safePercent(fraudActioned, fraudAlerts.length) : 0,
      unit: "%",
      source: "derived",
      status: "covered",
    },
  ];

  return {
    coverageSummary: {
      monetization: "covered",
      mvp_scope: "covered",
      competitive_landscape: "covered",
      key_metrics: "covered_with_partial_manual_inputs",
      go_to_market: "covered",
    },
    monetizationStrategies,
    platformTiers,
    addonModules,
    professionalServices,
    competitiveLandscape,
    goToMarketNotes,
    mvpScopeNotes,
    businessStats: {
      activeSubscriptions,
      totalSubscriptions: subscriptions.length,
      invoiceRevenue,
      successfulPaymentValue,
      transactionVolume: payments.length + settlements.length,
      settlementTransactionVolume,
      highRiskFraudAlerts: highRiskFraud,
    },
    metrics,
  };
}
