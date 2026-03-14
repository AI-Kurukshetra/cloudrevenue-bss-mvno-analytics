import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/audit";

const updateSchema = z.object({
  alert_id: z.string().uuid(),
  status: z.enum(["open", "investigating", "closed"]),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("fraud_alerts")
    .select("*, subscriptions(msisdn), accounts(account_number)")
    .eq("tenant_id", activeTenantId)
    .order("detected_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = updateSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("fraud_alerts")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.alert_id)
    .eq("tenant_id", activeTenantId)
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await writeAuditLog({
    tenantId: activeTenantId,
    actorUserId: user.id,
    action: "fraud_alert.update_status",
    entityType: "fraud_alert",
    entityId: data.id,
    metadata: { status: data.status },
  });

  return NextResponse.json({ data });
}
