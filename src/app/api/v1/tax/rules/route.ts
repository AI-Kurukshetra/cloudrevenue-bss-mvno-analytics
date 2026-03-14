import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  service_type: z.enum(["voice", "sms", "data"]),
  country_code: z.string().min(2).max(3).default("US"),
  tax_name: z.string().min(2).max(60),
  tax_rate_percent: z.number().nonnegative(),
  status: z.enum(["active", "inactive"]).default("active"),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tax_rules")
    .select("*")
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
    .from("tax_rules")
    .upsert(
      {
        tenant_id: activeTenantId,
        service_type: parsed.data.service_type,
        country_code: parsed.data.country_code.toUpperCase(),
        tax_name: parsed.data.tax_name,
        tax_rate_percent: parsed.data.tax_rate_percent,
        status: parsed.data.status,
        created_by: user.id,
      },
      { onConflict: "tenant_id,service_type,country_code,tax_name" }
    )
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await writeAuditLog({
    tenantId: activeTenantId,
    actorUserId: user.id,
    action: "tax_rule.upsert",
    entityType: "tax_rule",
    entityId: data.id,
    metadata: { service_type: data.service_type, tax_name: data.tax_name },
  });

  return NextResponse.json({ data }, { status: 201 });
}
