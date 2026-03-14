import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const createAccountSchema = z.object({
  customer_id: z.string().uuid(),
  account_type: z.enum(["prepaid", "postpaid", "hybrid"]),
  currency: z.string().length(3).default("USD"),
  credit_limit: z.number().nonnegative().default(0),
});

function buildAccountNumber() {
  const stamp = Date.now().toString().slice(-8);
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `ACC-${stamp}-${rand}`;
}

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("accounts")
    .select("*, customers(id, customer_number, full_name, business_name)")
    .eq("tenant_id", activeTenantId)
    .order("created_at", { ascending: false })
    .limit(100);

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
  const parsed = createAccountSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();

  const { data: customer, error: customerError } = await supabase
    .from("customers")
    .select("id, tenant_id")
    .eq("id", parsed.data.customer_id)
    .single();

  if (customerError || !customer || customer.tenant_id !== activeTenantId) {
    return NextResponse.json({ error: "Customer not found in active tenant" }, { status: 404 });
  }

  const { data, error } = await supabase
    .from("accounts")
    .insert({
      tenant_id: activeTenantId,
      customer_id: parsed.data.customer_id,
      account_number: buildAccountNumber(),
      account_type: parsed.data.account_type,
      status: "active",
      currency: parsed.data.currency.toUpperCase(),
      current_balance: 0,
      credit_limit: parsed.data.credit_limit,
      created_by: user.id,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data }, { status: 201 });
}
