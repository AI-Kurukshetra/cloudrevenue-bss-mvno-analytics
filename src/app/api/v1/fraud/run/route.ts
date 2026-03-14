import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/audit";

export async function POST() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { data: recent } = await supabase
    .from("cdrs")
    .select("id, subscription_id, msisdn, service_type, duration_seconds, usage_units")
    .eq("tenant_id", activeTenantId)
    .gte("event_time", since);

  const counts = new Map<string, number>();
  const subs = new Map<string, string | null>();
  for (const row of recent || []) {
    const key = row.msisdn;
    counts.set(key, (counts.get(key) || 0) + 1);
    subs.set(key, row.subscription_id ?? null);
  }

  let created = 0;
  for (const [msisdn, count] of Array.from(counts.entries())) {
    if (count < 15) continue;
    const subscriptionId = subs.get(msisdn) ?? null;

    let accountId: string | null = null;
    if (subscriptionId) {
      const { data: s } = await supabase
        .from("subscriptions")
        .select("account_id")
        .eq("id", subscriptionId)
        .eq("tenant_id", activeTenantId)
        .maybeSingle();
      accountId = s?.account_id ?? null;
    }

    const { error } = await supabase.from("fraud_alerts").insert({
      tenant_id: activeTenantId,
      subscription_id: subscriptionId,
      account_id: accountId,
      severity: count > 30 ? "critical" : "high",
      alert_type: "high_cdr_frequency",
      alert_message: `High usage velocity for ${msisdn}: ${count} CDRs in last 60 minutes`,
      status: "open",
    });
    if (!error) created += 1;
  }

  await writeAuditLog({
    tenantId: activeTenantId,
    actorUserId: user.id,
    action: "fraud.run",
    entityType: "fraud_engine",
    entityId: null,
    metadata: { alerts_created: created, cdr_scanned: recent?.length || 0 },
  });

  return NextResponse.json({ alerts_created: created, cdr_scanned: recent?.length || 0 });
}
