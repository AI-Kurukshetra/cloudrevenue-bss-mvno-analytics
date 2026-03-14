import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  account_id: z.string().uuid(),
  credit_score: z.number().int().min(300).max(900),
  credit_limit: z.number().nonnegative(),
  deposit_amount: z.number().nonnegative().default(0),
  risk_level: z.enum(["low", "medium", "high"]).default("medium"),
  status: z.enum(["active", "review", "blocked"]).default("active"),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("credit_profiles")
    .select("*, accounts(account_number)")
    .eq("tenant_id", activeTenantId)
    .order("created_at", { ascending: false });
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
    .from("credit_profiles")
    .upsert(
      {
        tenant_id: activeTenantId,
        ...parsed.data,
      },
      { onConflict: "tenant_id,account_id" }
    )
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await supabase
    .from("accounts")
    .update({ credit_limit: parsed.data.credit_limit })
    .eq("id", parsed.data.account_id)
    .eq("tenant_id", activeTenantId);

  return NextResponse.json({ data }, { status: 201 });
}
