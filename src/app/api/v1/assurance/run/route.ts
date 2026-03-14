import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/audit";

export async function POST() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createSupabaseServerClient();

  const { data: usage } = await supabase
    .from("usage_records")
    .select("billable_amount")
    .eq("tenant_id", activeTenantId)
    .in("rated_status", ["rated", "billed"]);
  const expected = (usage || []).reduce((sum, r) => sum + Number(r.billable_amount || 0), 0);

  const { data: lines } = await supabase
    .from("invoice_lines")
    .select("amount")
    .eq("tenant_id", activeTenantId)
    .eq("line_type", "usage");
  const actual = (lines || []).reduce((sum, r) => sum + Number(r.amount || 0), 0);

  const variance = expected - actual;
  const absVariance = Math.abs(variance);
  const status = absVariance < 0.01 ? "ok" : absVariance < 10 ? "warning" : "critical";

  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);

  const { data, error } = await supabase
    .from("revenue_assurance_checks")
    .insert({
      tenant_id: activeTenantId,
      check_name: "usage_to_invoice_reconciliation",
      period_start: start,
      period_end: end,
      expected_amount: Number(expected.toFixed(6)),
      actual_amount: Number(actual.toFixed(6)),
      variance_amount: Number(variance.toFixed(6)),
      status,
      details: { usage_records: usage?.length || 0, invoice_lines: lines?.length || 0 },
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await writeAuditLog({
    tenantId: activeTenantId,
    actorUserId: user.id,
    action: "assurance.run",
    entityType: "revenue_assurance",
    entityId: data.id,
    metadata: { expected: data.expected_amount, actual: data.actual_amount, variance: data.variance_amount },
  });

  return NextResponse.json({ data });
}
