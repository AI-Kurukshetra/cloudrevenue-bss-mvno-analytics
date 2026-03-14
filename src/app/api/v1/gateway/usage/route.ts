import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function sha256(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export async function POST(request: Request) {
  const apiKey = request.headers.get("x-api-key");
  if (!apiKey) return NextResponse.json({ error: "x-api-key required" }, { status: 401 });

  const hashed = sha256(apiKey);
  const supabase = await createSupabaseServerClient();

  const { data: keyRow } = await supabase
    .from("partner_api_keys")
    .select("id, tenant_id, partner_id, status")
    .eq("api_key_hash", hashed)
    .eq("status", "active")
    .maybeSingle();

  if (!keyRow) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });

  const minuteAgo = new Date(Date.now() - 60 * 1000).toISOString();
  const { count } = await supabase
    .from("api_request_logs")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", keyRow.tenant_id)
    .eq("partner_id", keyRow.partner_id)
    .eq("endpoint", "/gateway/usage")
    .gte("created_at", minuteAgo);

  if ((count || 0) >= 60) {
    await supabase.from("api_request_logs").insert({
      tenant_id: keyRow.tenant_id,
      partner_id: keyRow.partner_id,
      endpoint: "/gateway/usage",
      status_code: 429,
    });
    return NextResponse.json({ error: "Rate limit exceeded (60 req/min)" }, { status: 429 });
  }

  const body = await request.json();
  const sourceRecordId = body?.source_record_id || `GW-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const serviceType = body?.service_type;
  const msisdn = body?.msisdn;
  const quantity = Number(body?.quantity || 0);
  if (!["voice", "sms", "data"].includes(serviceType) || !msisdn || quantity <= 0) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { data: sub } = await supabase
    .from("subscriptions")
    .select("id, account_id")
    .eq("tenant_id", keyRow.tenant_id)
    .eq("msisdn", msisdn)
    .maybeSingle();

  const { data: cdr, error: cdrError } = await supabase
    .from("cdrs")
    .upsert(
      {
        tenant_id: keyRow.tenant_id,
        source: "partner_gateway",
        source_record_id: sourceRecordId,
        subscription_id: sub?.id ?? null,
        msisdn,
        service_type: serviceType,
        event_time: new Date().toISOString(),
        duration_seconds: serviceType === "voice" ? quantity : null,
        usage_units: serviceType === "voice" ? null : quantity,
        ingest_status: "normalized",
        raw_payload: body,
      },
      { onConflict: "tenant_id,source,source_record_id" }
    )
    .select("*")
    .single();

  if (cdrError || !cdr) return NextResponse.json({ error: cdrError?.message || "CDR ingest failed" }, { status: 400 });

  await supabase.from("usage_records").upsert(
    {
      tenant_id: keyRow.tenant_id,
      cdr_id: cdr.id,
      subscription_id: sub?.id ?? null,
      account_id: sub?.account_id ?? null,
      service_type: serviceType,
      quantity,
      unit_type: serviceType === "voice" ? "seconds" : serviceType === "sms" ? "messages" : "mb",
      rated_status: "pending",
      billable_amount: 0,
      currency: "USD",
      processed_at: new Date().toISOString(),
    },
    { onConflict: "cdr_id" }
  );

  await supabase.from("api_request_logs").insert({
    tenant_id: keyRow.tenant_id,
    partner_id: keyRow.partner_id,
    endpoint: "/gateway/usage",
    status_code: 201,
  });

  return NextResponse.json({ ok: true, cdr_id: cdr.id }, { status: 201 });
}
