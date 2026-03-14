import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const retrySchema = z.object({
  payment_id: z.string().uuid(),
});

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = retrySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: payment, error: payError } = await supabase
    .from("payments")
    .select("*")
    .eq("id", parsed.data.payment_id)
    .eq("tenant_id", activeTenantId)
    .single();

  if (payError || !payment) return NextResponse.json({ error: "Payment not found" }, { status: 404 });

  const nextAttempt = Number(payment.retry_count || 0) + 1;
  const success = nextAttempt >= 2;

  const { data: updated, error: updateError } = await supabase
    .from("payments")
    .update({
      retry_count: nextAttempt,
      status: success ? "success" : "failed",
      paid_at: success ? new Date().toISOString() : null,
    })
    .eq("id", payment.id)
    .eq("tenant_id", activeTenantId)
    .select("*")
    .single();

  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 400 });

  await supabase.from("payment_transactions").insert({
    tenant_id: activeTenantId,
    payment_id: payment.id,
    attempt_no: nextAttempt,
    status: success ? "success" : "failed",
    request_payload: { retry: true },
    response_payload: { simulated: true },
  });

  if (success && payment.invoice_id) {
    await supabase
      .from("invoices")
      .update({ status: "paid" })
      .eq("id", payment.invoice_id)
      .eq("tenant_id", activeTenantId);
  }

  return NextResponse.json({ data: updated });
}
