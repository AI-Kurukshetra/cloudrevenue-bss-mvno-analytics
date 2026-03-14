import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();

  const { data: rules } = await supabase
    .from("notification_rules")
    .select("*")
    .eq("tenant_id", activeTenantId)
    .eq("status", "active");

  let sent = 0;
  for (const rule of rules || []) {
    if (rule.rule_type === "usage_threshold") {
      const { data: usages } = await supabase
        .from("usage_records")
        .select("id, account_id, subscription_id, quantity, service_type")
        .eq("tenant_id", activeTenantId)
        .eq("service_type", rule.service_type)
        .gte("quantity", Number(rule.threshold_value || 0))
        .order("processed_at", { ascending: false })
        .limit(25);

      if (usages?.length) {
        await supabase.from("notifications").insert(
          usages.map((u) => ({
            tenant_id: activeTenantId,
            account_id: u.account_id,
            subscription_id: u.subscription_id,
            rule_id: rule.id,
            channel: rule.channel,
            template_code: "usage_threshold",
            payload: { usage_record_id: u.id, quantity: u.quantity, service_type: u.service_type },
            status: "sent",
            sent_at: new Date().toISOString(),
          }))
        );
        sent += usages.length;
      }
    }

    if (rule.rule_type === "low_balance") {
      const { data: wallets } = await supabase
        .from("wallet_accounts")
        .select("id, account_id, balance")
        .eq("tenant_id", activeTenantId)
        .lte("balance", Number(rule.threshold_value || 0));

      if (wallets?.length) {
        await supabase.from("notifications").insert(
          wallets.map((w) => ({
            tenant_id: activeTenantId,
            account_id: w.account_id,
            rule_id: rule.id,
            channel: rule.channel,
            template_code: "low_balance",
            payload: { wallet_id: w.id, balance: w.balance },
            status: "sent",
            sent_at: new Date().toISOString(),
          }))
        );
        sent += wallets.length;
      }
    }
  }

  return NextResponse.json({ notifications_sent: sent });
}
