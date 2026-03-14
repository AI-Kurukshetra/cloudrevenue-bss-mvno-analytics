import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  account_id: z.string().uuid().optional(),
  customer_id: z.string().uuid().optional(),
  subscription_id: z.string().uuid().optional(),
  channel: z.enum(["email", "sms", "push", "webhook"]),
  template_code: z.string().min(2).max(80),
  payload: z.record(z.string(), z.any()).default({}),
});

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("notifications")
    .insert({
      tenant_id: activeTenantId,
      account_id: parsed.data.account_id ?? null,
      customer_id: parsed.data.customer_id ?? null,
      subscription_id: parsed.data.subscription_id ?? null,
      channel: parsed.data.channel,
      template_code: parsed.data.template_code,
      payload: parsed.data.payload,
      status: "sent",
      sent_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
