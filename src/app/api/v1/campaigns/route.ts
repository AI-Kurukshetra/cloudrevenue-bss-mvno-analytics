import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const campaignSchema = z.object({
  code: z.string().min(2).max(40),
  name: z.string().min(2).max(120),
  discount_type: z.enum(["percent", "fixed"]),
  discount_value: z.number().positive(),
  service_type: z.enum(["voice", "sms", "data"]).optional(),
  start_date: z.string(),
  end_date: z.string(),
  status: z.enum(["active", "inactive"]).default("active"),
});

const assignSchema = z.object({
  promotion_id: z.string().uuid(),
  subscription_id: z.string().uuid(),
  status: z.enum(["active", "inactive"]).default("active"),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("promotions")
    .select("*, promotion_subscriptions(subscription_id, status)")
    .eq("tenant_id", activeTenantId)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();

  if (body?.promotion_id && body?.subscription_id) {
    const parsedAssign = assignSchema.safeParse(body);
    if (!parsedAssign.success) return NextResponse.json({ error: parsedAssign.error.flatten() }, { status: 400 });
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("promotion_subscriptions")
      .upsert(
        {
          tenant_id: activeTenantId,
          promotion_id: parsedAssign.data.promotion_id,
          subscription_id: parsedAssign.data.subscription_id,
          status: parsedAssign.data.status,
        },
        { onConflict: "promotion_id,subscription_id" }
      )
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data }, { status: 201 });
  }

  const parsed = campaignSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("promotions")
    .insert({
      tenant_id: activeTenantId,
      ...parsed.data,
      code: parsed.data.code.toUpperCase(),
      created_by: user.id,
    })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
