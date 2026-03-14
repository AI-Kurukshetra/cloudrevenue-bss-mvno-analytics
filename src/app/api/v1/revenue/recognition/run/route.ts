import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();

  const { data: paidInvoices } = await supabase
    .from("invoices")
    .select("id, account_id, total_due, currency, status")
    .eq("tenant_id", activeTenantId)
    .eq("status", "paid");

  let inserted = 0;
  for (const invoice of paidInvoices || []) {
    const { error } = await supabase.from("revenue_recognition_entries").insert({
      tenant_id: activeTenantId,
      invoice_id: invoice.id,
      account_id: invoice.account_id,
      recognition_date: new Date().toISOString().slice(0, 10),
      recognized_amount: invoice.total_due,
      currency: invoice.currency,
      status: "recognized",
      details: { source: "invoice_paid" },
    });
    if (!error) inserted += 1;
  }

  return NextResponse.json({ entries_created: inserted });
}
