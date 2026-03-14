import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const fallbackRates: Record<string, { unit_type: "seconds" | "messages" | "mb"; rate: number }> = {
  voice: { unit_type: "seconds", rate: 0.01 },
  sms: { unit_type: "messages", rate: 0.03 },
  data: { unit_type: "mb", rate: 0.002 },
};

export async function POST() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();

  const { data: pending, error: pendingError } = await supabase
    .from("usage_records")
    .select("id, service_type, quantity")
    .eq("tenant_id", activeTenantId)
    .eq("rated_status", "pending")
    .limit(500);

  if (pendingError) {
    return NextResponse.json({ error: pendingError.message }, { status: 400 });
  }

  if (!pending?.length) {
    return NextResponse.json({ processed: 0, message: "No pending usage records" });
  }

  const { data: cards } = await supabase
    .from("rate_cards")
    .select("service_type, unit_type, rate_per_unit, currency")
    .eq("tenant_id", activeTenantId)
    .eq("status", "active");

  const rateMap = new Map<string, { rate_per_unit: number; currency: string }>();
  (cards || []).forEach((c) => {
    rateMap.set(`${c.service_type}:${c.unit_type}`, {
      rate_per_unit: Number(c.rate_per_unit),
      currency: c.currency,
    });
  });

  let processed = 0;
  for (const row of pending) {
    const fallback = fallbackRates[row.service_type];
    const key = `${row.service_type}:${fallback.unit_type}`;
    const card = rateMap.get(key);
    const rate = card?.rate_per_unit ?? fallback.rate;
    const currency = card?.currency ?? "USD";
    const amount = Number(row.quantity) * rate;

    const { error } = await supabase
      .from("usage_records")
      .update({
        billable_amount: Number(amount.toFixed(6)),
        currency,
        rated_status: "rated",
      })
      .eq("id", row.id)
      .eq("tenant_id", activeTenantId);

    if (!error) processed += 1;
  }

  return NextResponse.json({ processed });
}
