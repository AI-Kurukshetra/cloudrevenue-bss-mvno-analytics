import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const createSubscriptionSchema = z.object({
  customer_id: z.string().uuid(),
  account_id: z.string().uuid(),
  plan_id: z.string().uuid(),
  msisdn: z.string().min(8).max(20),
  sim_id: z.string().uuid().optional(),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("subscriptions")
    .select(
      "*, customers(id, customer_number, full_name, business_name), accounts(id, account_number), plans(id, code, name, billing_type)"
    )
    .eq("tenant_id", activeTenantId)
    .order("created_at", { ascending: false });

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
  const parsed = createSubscriptionSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();

  const [customerRes, accountRes, planRes] = await Promise.all([
    supabase.from("customers").select("id, tenant_id").eq("id", parsed.data.customer_id).single(),
    supabase.from("accounts").select("id, tenant_id").eq("id", parsed.data.account_id).single(),
    supabase.from("plans").select("id, tenant_id").eq("id", parsed.data.plan_id).single(),
  ]);

  if (customerRes.error || !customerRes.data || customerRes.data.tenant_id !== activeTenantId) {
    return NextResponse.json({ error: "Customer not found in active tenant" }, { status: 404 });
  }
  if (accountRes.error || !accountRes.data || accountRes.data.tenant_id !== activeTenantId) {
    return NextResponse.json({ error: "Account not found in active tenant" }, { status: 404 });
  }
  if (planRes.error || !planRes.data || planRes.data.tenant_id !== activeTenantId) {
    return NextResponse.json({ error: "Plan not found in active tenant" }, { status: 404 });
  }

  const { data, error } = await supabase
    .from("subscriptions")
    .insert({
      tenant_id: activeTenantId,
      customer_id: parsed.data.customer_id,
      account_id: parsed.data.account_id,
      plan_id: parsed.data.plan_id,
      msisdn: parsed.data.msisdn,
      sim_id: parsed.data.sim_id ?? null,
      status: "pending",
      created_by: user.id,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (parsed.data.sim_id) {
    await supabase
      .from("sim_inventory")
      .update({
        status: "assigned",
        assigned_subscription_id: data.id,
      })
      .eq("id", parsed.data.sim_id)
      .eq("tenant_id", activeTenantId);
  }

  return NextResponse.json({ data }, { status: 201 });
}
