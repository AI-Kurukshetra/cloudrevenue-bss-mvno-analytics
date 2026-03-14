import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  sim_id: z.string().uuid(),
  subscription_id: z.string().uuid(),
});

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const { error: simError } = await supabase
    .from("sim_inventory")
    .update({ status: "assigned", assigned_subscription_id: parsed.data.subscription_id })
    .eq("id", parsed.data.sim_id)
    .eq("tenant_id", activeTenantId);
  if (simError) return NextResponse.json({ error: simError.message }, { status: 400 });

  const { data: sub, error: subError } = await supabase
    .from("subscriptions")
    .update({ sim_id: parsed.data.sim_id, status: "active", activated_at: new Date().toISOString() })
    .eq("id", parsed.data.subscription_id)
    .eq("tenant_id", activeTenantId)
    .select("*")
    .single();
  if (subError) return NextResponse.json({ error: subError.message }, { status: 400 });

  return NextResponse.json({ data: sub });
}
