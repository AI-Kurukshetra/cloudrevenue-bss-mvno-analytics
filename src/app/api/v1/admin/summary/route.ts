import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function getCount(supabase: any, table: string, tenantId: string) {
  const { count, error } = await supabase
    .from(table)
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId);
  if (error) return 0;
  return count ?? 0;
}

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const [customers, accounts, products, plans, subscriptions, cdrs, invoices, payments, taxRules, fraudAlerts, assuranceChecks, settlements, auditLogs, partners, tickets, notifications, wallets, promotions, exchangeRates, creditProfiles, dunningCases, revenueRecognition, inventoryItems] = await Promise.all([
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

  return NextResponse.json({
    tenant_id: activeTenantId,
    stats: {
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
    },
  });
}
