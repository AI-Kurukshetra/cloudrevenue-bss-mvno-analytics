import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const body = await request.json();
  const paymentId = body?.payment_id as string | undefined;
  const status = body?.status as "success" | "failed" | undefined;

  if (!paymentId || !status) {
    return NextResponse.json({ error: "payment_id and status are required" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: payment, error } = await supabase
    .from("payments")
    .select("*")
    .eq("id", paymentId)
    .single();

  if (error || !payment) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }

  const { error: updateError } = await supabase
    .from("payments")
    .update({
      status,
      paid_at: status === "success" ? new Date().toISOString() : null,
    })
    .eq("id", payment.id);
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 400 });

  if (status === "success" && payment.invoice_id) {
    await supabase
      .from("invoices")
      .update({ status: "paid" })
      .eq("id", payment.invoice_id);
  }

  return NextResponse.json({ ok: true });
}
