import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  period_start: z.string(),
  period_end: z.string(),
  carrier_name: z.string().min(2).default("Default Carrier"),
});

const settlementRates: Record<string, number> = {
  voice: 0.004,
  sms: 0.01,
  data: 0.0007,
};

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("settlements")
    .select("*, settlement_lines(*)")
    .eq("tenant_id", activeTenantId)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const { data: cdrs } = await supabase
    .from("cdrs")
    .select("service_type, network_code, duration_seconds, usage_units")
    .eq("tenant_id", activeTenantId)
    .gte("event_time", parsed.data.period_start)
    .lte("event_time", `${parsed.data.period_end}T23:59:59.999Z`);

  const grouped = new Map<string, { service_type: string; network_code: string; usage_count: number; amount: number }>();
  for (const cdr of cdrs || []) {
    const serviceType = cdr.service_type;
    const units =
      serviceType === "voice" ? Number(cdr.duration_seconds || 0) : Number(cdr.usage_units || 0);
    const rate = settlementRates[serviceType] ?? 0;
    const key = `${serviceType}:${cdr.network_code || "unknown"}`;
    const existing = grouped.get(key) || {
      service_type: serviceType,
      network_code: cdr.network_code || "unknown",
      usage_count: 0,
      amount: 0,
    };
    existing.usage_count += units;
    existing.amount += units * rate;
    grouped.set(key, existing);
  }

  const total = Array.from(grouped.values()).reduce((sum, x) => sum + x.amount, 0);
  const { data: settlement, error: settlementError } = await supabase
    .from("settlements")
    .insert({
      tenant_id: activeTenantId,
      period_start: parsed.data.period_start,
      period_end: parsed.data.period_end,
      carrier_name: parsed.data.carrier_name,
      currency: "USD",
      total_amount: Number(total.toFixed(6)),
      status: "calculated",
    })
    .select("*")
    .single();

  if (settlementError || !settlement) {
    return NextResponse.json({ error: settlementError?.message || "Settlement failed" }, { status: 400 });
  }

  if (grouped.size > 0) {
    await supabase.from("settlement_lines").insert(
      Array.from(grouped.values()).map((row) => ({
        tenant_id: activeTenantId,
        settlement_id: settlement.id,
        service_type: row.service_type,
        network_code: row.network_code,
        usage_count: Number(row.usage_count.toFixed(6)),
        rate_per_unit: settlementRates[row.service_type] ?? 0,
        amount: Number(row.amount.toFixed(6)),
      }))
    );
  }

  await writeAuditLog({
    tenantId: activeTenantId,
    actorUserId: user.id,
    action: "settlement.run",
    entityType: "settlement",
    entityId: settlement.id,
    metadata: { lines: grouped.size, total_amount: settlement.total_amount },
  });

  return NextResponse.json({ data: settlement }, { status: 201 });
}
