import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  base_currency: z.string().length(3),
  quote_currency: z.string().length(3),
  rate: z.number().positive(),
  effective_date: z.string().optional(),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("exchange_rates")
    .select("*")
    .eq("tenant_id", activeTenantId)
    .order("effective_date", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("exchange_rates")
    .upsert(
      {
        tenant_id: activeTenantId,
        base_currency: parsed.data.base_currency.toUpperCase(),
        quote_currency: parsed.data.quote_currency.toUpperCase(),
        rate: parsed.data.rate,
        effective_date: parsed.data.effective_date || new Date().toISOString().slice(0, 10),
        created_by: user.id,
      },
      { onConflict: "tenant_id,base_currency,quote_currency,effective_date" }
    )
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
