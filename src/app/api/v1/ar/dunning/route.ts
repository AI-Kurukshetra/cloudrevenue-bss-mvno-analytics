import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const updateSchema = z.object({
  case_id: z.string().uuid(),
  stage: z.number().int().min(1).max(5).optional(),
  status: z.enum(["open", "in_progress", "resolved", "writeoff"]).optional(),
  notes: z.string().max(500).optional(),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("dunning_cases")
    .select("*, accounts(account_number), invoices(invoice_number, due_date)")
    .eq("tenant_id", activeTenantId)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();
  const supabase = await createSupabaseServerClient();

  if (body?.case_id) {
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    const { data, error } = await supabase
      .from("dunning_cases")
      .update({
        stage: parsed.data.stage,
        status: parsed.data.status,
        notes: parsed.data.notes,
        next_action_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .eq("id", parsed.data.case_id)
      .eq("tenant_id", activeTenantId)
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data });
  }

  const today = new Date().toISOString().slice(0, 10);
  const { data: overdue } = await supabase
    .from("invoices")
    .select("id, account_id, total_due, due_date")
    .eq("tenant_id", activeTenantId)
    .in("status", ["issued", "partial", "overdue"])
    .lt("due_date", today);

  let created = 0;
  for (const inv of overdue || []) {
    const { error } = await supabase.from("dunning_cases").insert({
      tenant_id: activeTenantId,
      account_id: inv.account_id,
      invoice_id: inv.id,
      stage: 1,
      amount_due: inv.total_due,
      status: "open",
      next_action_at: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      notes: `Auto-created from overdue invoice due ${inv.due_date}`,
    });
    if (!error) created += 1;
  }

  return NextResponse.json({ cases_created: created });
}
