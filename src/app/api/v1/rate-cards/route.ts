import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const rateCardSchema = z.object({
  service_type: z.enum(["voice", "sms", "data"]),
  unit_type: z.enum(["seconds", "messages", "mb"]),
  rate_per_unit: z.number().nonnegative(),
  currency: z.string().length(3).default("USD"),
  status: z.enum(["active", "inactive"]).default("active"),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("rate_cards")
    .select("*")
    .eq("tenant_id", activeTenantId)
    .order("service_type");
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = rateCardSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("rate_cards")
    .upsert(
      {
        tenant_id: activeTenantId,
        service_type: parsed.data.service_type,
        unit_type: parsed.data.unit_type,
        rate_per_unit: parsed.data.rate_per_unit,
        currency: parsed.data.currency.toUpperCase(),
        status: parsed.data.status,
        created_by: user.id,
      },
      { onConflict: "tenant_id,service_type,unit_type" }
    )
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
