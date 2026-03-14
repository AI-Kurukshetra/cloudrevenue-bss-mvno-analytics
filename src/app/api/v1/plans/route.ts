import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const createPlanSchema = z.object({
  product_id: z.string().uuid(),
  code: z.string().min(2).max(40),
  name: z.string().min(2).max(120),
  billing_type: z.enum(["prepaid", "postpaid"]),
  recurring_fee: z.number().nonnegative().default(0),
  currency: z.string().length(3).default("USD"),
  status: z.enum(["active", "inactive"]).default("active"),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("plans")
    .select("*, products(id, code, name, service_type)")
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
  const parsed = createPlanSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();

  const { data: product, error: productError } = await supabase
    .from("products")
    .select("id, tenant_id")
    .eq("id", parsed.data.product_id)
    .single();

  if (productError || !product || product.tenant_id !== activeTenantId) {
    return NextResponse.json({ error: "Product not found in active tenant" }, { status: 404 });
  }

  const { data, error } = await supabase
    .from("plans")
    .insert({
      tenant_id: activeTenantId,
      product_id: parsed.data.product_id,
      code: parsed.data.code.toUpperCase(),
      name: parsed.data.name,
      billing_type: parsed.data.billing_type,
      recurring_fee: parsed.data.recurring_fee,
      currency: parsed.data.currency.toUpperCase(),
      status: parsed.data.status,
      created_by: user.id,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data }, { status: 201 });
}
