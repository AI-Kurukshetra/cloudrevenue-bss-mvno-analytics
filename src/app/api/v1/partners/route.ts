import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(2).max(120),
  partner_type: z.enum(["carrier", "payment_provider", "reseller", "integrator"]),
  contact_email: z.string().email().optional(),
  status: z.enum(["active", "inactive"]).default("active"),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("partners")
    .select("*, partner_api_keys(id, key_name, status, created_at)")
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
    .from("partners")
    .insert({
      tenant_id: activeTenantId,
      name: parsed.data.name,
      partner_type: parsed.data.partner_type,
      contact_email: parsed.data.contact_email ?? null,
      status: parsed.data.status,
      created_by: user.id,
    })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await writeAuditLog({
    tenantId: activeTenantId,
    actorUserId: user.id,
    action: "partner.create",
    entityType: "partner",
    entityId: data.id,
    metadata: { name: data.name, partner_type: data.partner_type },
  });

  return NextResponse.json({ data }, { status: 201 });
}
