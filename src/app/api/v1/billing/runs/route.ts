import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const billingSchema = z.object({
  period_start: z.string(),
  period_end: z.string(),
  due_days: z.number().int().positive().default(10),
});

function invoiceNo(accountNumber: string) {
  return `INV-${Date.now()}-${accountNumber.slice(-4)}`;
}

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("billing_runs")
    .select("*")
    .eq("tenant_id", activeTenantId)
    .order("started_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = billingSchema.safeParse(await request.json());
  if (!payload.success) {
    return NextResponse.json({ error: payload.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: run, error: runError } = await supabase
    .from("billing_runs")
    .insert({
      tenant_id: activeTenantId,
      billing_period_start: payload.data.period_start,
      billing_period_end: payload.data.period_end,
      status: "running",
    })
    .select("*")
    .single();
  if (runError) return NextResponse.json({ error: runError.message }, { status: 400 });

  const { data: ratedUsage, error: usageError } = await supabase
    .from("usage_records")
    .select("id, account_id, subscription_id, quantity, unit_type, billable_amount, currency, service_type")
    .eq("tenant_id", activeTenantId)
    .eq("rated_status", "rated");
  if (usageError) return NextResponse.json({ error: usageError.message }, { status: 400 });

  const grouped = new Map<string, typeof ratedUsage>();
  (ratedUsage || []).forEach((u) => {
    if (!u.account_id) return;
    const arr = grouped.get(u.account_id) || [];
    arr.push(u);
    grouped.set(u.account_id, arr);
  });

  let invoicesCreated = 0;
  for (const [accountId, rows] of Array.from(grouped.entries())) {
    const { data: account } = await supabase
      .from("accounts")
      .select("id, account_number, currency")
      .eq("id", accountId)
      .eq("tenant_id", activeTenantId)
      .single();
    if (!account) continue;

    const subtotal = rows.reduce((sum, r) => sum + Number(r.billable_amount || 0), 0);
    if (subtotal <= 0) continue;

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + payload.data.due_days);

    const { data: invoice, error: invError } = await supabase
      .from("invoices")
      .insert({
        tenant_id: activeTenantId,
        account_id: accountId,
        billing_run_id: run.id,
        invoice_number: invoiceNo(account.account_number),
        period_start: payload.data.period_start,
        period_end: payload.data.period_end,
        subtotal: Number(subtotal.toFixed(6)),
        tax_total: 0,
        total_due: Number(subtotal.toFixed(6)),
        currency: account.currency || "USD",
        status: "issued",
        due_date: dueDate.toISOString().slice(0, 10),
      })
      .select("*")
      .single();
    if (invError || !invoice) continue;
    invoicesCreated += 1;

    const lines = rows.map((r) => ({
      tenant_id: activeTenantId,
      invoice_id: invoice.id,
      account_id: accountId,
      subscription_id: r.subscription_id,
      line_type: "usage",
      description: `${r.service_type.toUpperCase()} usage`,
      quantity: r.quantity,
      unit_price: Number(r.quantity) > 0 ? Number(r.billable_amount) / Number(r.quantity) : 0,
      amount: r.billable_amount,
      currency: r.currency || "USD",
      usage_record_id: r.id,
    }));

    await supabase.from("invoice_lines").insert(lines);
    await supabase
      .from("usage_records")
      .update({ rated_status: "billed" })
      .in("id", rows.map((r) => r.id))
      .eq("tenant_id", activeTenantId);
  }

  await supabase
    .from("billing_runs")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", run.id)
    .eq("tenant_id", activeTenantId);

  return NextResponse.json({ billing_run_id: run.id, invoices_created: invoicesCreated });
}
