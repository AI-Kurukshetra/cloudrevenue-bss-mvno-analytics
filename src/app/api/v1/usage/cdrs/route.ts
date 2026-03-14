import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const createCdrSchema = z.object({
  source: z.string().min(2).max(40).default("manual"),
  source_record_id: z.string().min(2).max(120),
  msisdn: z.string().min(8).max(20),
  service_type: z.enum(["voice", "sms", "data"]),
  event_time: z.string().datetime(),
  duration_seconds: z.number().int().nonnegative().optional(),
  usage_units: z.number().nonnegative().optional(),
  destination: z.string().max(40).optional(),
  network_code: z.string().max(20).optional(),
  raw_payload: z.record(z.string(), z.any()).optional(),
});

function normalizeUsage(serviceType: "voice" | "sms" | "data", payload: z.infer<typeof createCdrSchema>) {
  if (serviceType === "voice") {
    return { quantity: payload.duration_seconds ?? payload.usage_units ?? 0, unit_type: "seconds" as const };
  }
  if (serviceType === "sms") {
    return { quantity: payload.usage_units ?? 1, unit_type: "messages" as const };
  }
  return { quantity: payload.usage_units ?? 0, unit_type: "mb" as const };
}

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("cdrs")
    .select("*, usage_records(*)")
    .eq("tenant_id", activeTenantId)
    .order("event_time", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = await request.json();
  const parsed = createCdrSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("id, account_id")
    .eq("tenant_id", activeTenantId)
    .eq("msisdn", parsed.data.msisdn)
    .maybeSingle();

  const { data: cdr, error: cdrError } = await supabase
    .from("cdrs")
    .upsert(
      {
        tenant_id: activeTenantId,
        source: parsed.data.source,
        source_record_id: parsed.data.source_record_id,
        subscription_id: subscription?.id ?? null,
        msisdn: parsed.data.msisdn,
        service_type: parsed.data.service_type,
        event_time: parsed.data.event_time,
        duration_seconds: parsed.data.duration_seconds ?? null,
        usage_units: parsed.data.usage_units ?? null,
        destination: parsed.data.destination ?? null,
        network_code: parsed.data.network_code ?? null,
        raw_payload: parsed.data.raw_payload ?? {},
        ingest_status: "normalized",
      },
      { onConflict: "tenant_id,source,source_record_id" }
    )
    .select("*")
    .single();

  if (cdrError) {
    return NextResponse.json({ error: cdrError.message }, { status: 400 });
  }

  const normalized = normalizeUsage(parsed.data.service_type, parsed.data);
  const { data: usage, error: usageError } = await supabase
    .from("usage_records")
    .upsert(
      {
        tenant_id: activeTenantId,
        cdr_id: cdr.id,
        subscription_id: subscription?.id ?? null,
        account_id: subscription?.account_id ?? null,
        service_type: parsed.data.service_type,
        quantity: normalized.quantity,
        unit_type: normalized.unit_type,
        rated_status: "pending",
        billable_amount: 0,
        currency: "USD",
        processed_at: new Date().toISOString(),
      },
      { onConflict: "cdr_id" }
    )
    .select("*")
    .single();

  if (usageError) {
    return NextResponse.json({ error: usageError.message }, { status: 400 });
  }

  return NextResponse.json({ cdr, usage }, { status: 201 });
}
