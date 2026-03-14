import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  msisdn: z.string().min(8).max(20),
  source_record_id: z.string().min(2).max(120).optional(),
  service_type: z.enum(["voice", "sms", "data"]),
  quantity: z.number().positive(),
  destination: z.string().max(40).optional(),
});

const defaultRates: Record<"voice" | "sms" | "data", { unit_type: "seconds" | "messages" | "mb"; rate: number }> = {
  voice: { unit_type: "seconds", rate: 0.01 },
  sms: { unit_type: "messages", rate: 0.03 },
  data: { unit_type: "mb", rate: 0.002 },
};

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const { data: sub, error: subErr } = await supabase
    .from("subscriptions")
    .select("id, account_id, status")
    .eq("tenant_id", activeTenantId)
    .eq("msisdn", parsed.data.msisdn)
    .single();
  if (subErr || !sub) return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
  if (sub.status !== "active") return NextResponse.json({ error: "Subscription is not active" }, { status: 400 });

  const fallback = defaultRates[parsed.data.service_type];
  const { data: rateCard } = await supabase
    .from("rate_cards")
    .select("rate_per_unit, currency")
    .eq("tenant_id", activeTenantId)
    .eq("service_type", parsed.data.service_type)
    .eq("unit_type", fallback.unit_type)
    .eq("status", "active")
    .maybeSingle();

  let amount = parsed.data.quantity * Number(rateCard?.rate_per_unit ?? fallback.rate);
  let currency = rateCard?.currency || "USD";

  const today = new Date().toISOString().slice(0, 10);
  const { data: promoLinks } = await supabase
    .from("promotion_subscriptions")
    .select("promotion_id")
    .eq("tenant_id", activeTenantId)
    .eq("subscription_id", sub.id)
    .eq("status", "active");
  if (promoLinks?.length) {
    const { data: promos } = await supabase
      .from("promotions")
      .select("*")
      .in("id", promoLinks.map((p) => p.promotion_id))
      .eq("tenant_id", activeTenantId)
      .eq("status", "active")
      .lte("start_date", today)
      .gte("end_date", today);
    for (const promo of promos || []) {
      if (promo.service_type && promo.service_type !== parsed.data.service_type) continue;
      if (promo.discount_type === "percent") {
        amount -= amount * (Number(promo.discount_value) / 100);
      } else {
        amount -= Number(promo.discount_value);
      }
    }
  }
  amount = Math.max(0, Number(amount.toFixed(6)));

  const sourceRecord = parsed.data.source_record_id || `RT-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const { data: cdr, error: cdrError } = await supabase
    .from("cdrs")
    .insert({
      tenant_id: activeTenantId,
      source: "realtime",
      source_record_id: sourceRecord,
      subscription_id: sub.id,
      msisdn: parsed.data.msisdn,
      service_type: parsed.data.service_type,
      event_time: new Date().toISOString(),
      duration_seconds: parsed.data.service_type === "voice" ? parsed.data.quantity : null,
      usage_units: parsed.data.service_type === "voice" ? null : parsed.data.quantity,
      destination: parsed.data.destination ?? null,
      ingest_status: "rated",
      raw_payload: { realtime: true },
    })
    .select("*")
    .single();
  if (cdrError || !cdr) return NextResponse.json({ error: cdrError?.message || "CDR failed" }, { status: 400 });

  const { data: usage, error: usageError } = await supabase
    .from("usage_records")
    .insert({
      tenant_id: activeTenantId,
      cdr_id: cdr.id,
      subscription_id: sub.id,
      account_id: sub.account_id,
      service_type: parsed.data.service_type,
      quantity: parsed.data.quantity,
      unit_type: fallback.unit_type,
      rated_status: "rated",
      billable_amount: amount,
      currency,
      processed_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  if (usageError || !usage) return NextResponse.json({ error: usageError?.message || "Usage failed" }, { status: 400 });

  const { data: account } = await supabase
    .from("accounts")
    .select("account_type")
    .eq("id", sub.account_id)
    .eq("tenant_id", activeTenantId)
    .maybeSingle();

  if (account?.account_type === "prepaid") {
    const { data: wallet } = await supabase
      .from("wallet_accounts")
      .select("*")
      .eq("tenant_id", activeTenantId)
      .eq("account_id", sub.account_id)
      .maybeSingle();
    if (!wallet || Number(wallet.balance) < amount) {
      return NextResponse.json({ error: "Insufficient prepaid balance" }, { status: 402 });
    }
    const newBalance = Number(wallet.balance) - amount;
    await supabase
      .from("wallet_accounts")
      .update({ balance: Number(newBalance.toFixed(6)) })
      .eq("id", wallet.id)
      .eq("tenant_id", activeTenantId);
    await supabase.from("wallet_transactions").insert({
      tenant_id: activeTenantId,
      wallet_id: wallet.id,
      account_id: sub.account_id,
      subscription_id: sub.id,
      usage_record_id: usage.id,
      type: "debit",
      amount: -amount,
      currency,
      description: `Realtime ${parsed.data.service_type} charge`,
    });
  }

  return NextResponse.json({ data: { cdr, usage, amount, currency } }, { status: 201 });
}
