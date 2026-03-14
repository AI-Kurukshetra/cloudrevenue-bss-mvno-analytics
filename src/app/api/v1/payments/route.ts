import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const paymentSchema = z.object({
  invoice_id: z.string().uuid(),
  amount: z.number().positive(),
  payment_method: z.string().default("card"),
  provider: z.string().default("manual"),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("payments")
    .select("*, invoices(id, invoice_number, total_due)")
    .eq("tenant_id", activeTenantId)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = paymentSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: invoice, error: invError } = await supabase
    .from("invoices")
    .select("id, account_id, currency, total_due, status")
    .eq("id", parsed.data.invoice_id)
    .eq("tenant_id", activeTenantId)
    .single();

  if (invError || !invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

  const success = parsed.data.amount >= Number(invoice.total_due);
  const now = new Date().toISOString();
  const { data: payment, error } = await supabase
    .from("payments")
    .insert({
      tenant_id: activeTenantId,
      account_id: invoice.account_id,
      invoice_id: invoice.id,
      amount: parsed.data.amount,
      currency: invoice.currency,
      payment_method: parsed.data.payment_method,
      provider: parsed.data.provider,
      status: success ? "success" : "failed",
      paid_at: success ? now : null,
      provider_ref: `PMT-${Date.now()}`,
    })
    .select("*")
    .single();

  if (error || !payment) return NextResponse.json({ error: error?.message || "Payment failed" }, { status: 400 });

  await supabase.from("payment_transactions").insert({
    tenant_id: activeTenantId,
    payment_id: payment.id,
    attempt_no: 1,
    status: success ? "success" : "failed",
    request_payload: parsed.data,
    response_payload: { provider_ref: payment.provider_ref },
  });

  if (success) {
    await supabase
      .from("invoices")
      .update({ status: "paid" })
      .eq("id", invoice.id)
      .eq("tenant_id", activeTenantId);
  }

  return NextResponse.json({ data: payment }, { status: 201 });
}
