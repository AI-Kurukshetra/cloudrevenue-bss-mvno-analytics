import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  partner_id: z.string().uuid(),
  key_name: z.string().min(2).max(80),
});

function generateToken() {
  return `crbss_${crypto.randomBytes(24).toString("hex")}`;
}

function sha256(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const { data: partner, error: partnerError } = await supabase
    .from("partners")
    .select("id")
    .eq("id", parsed.data.partner_id)
    .eq("tenant_id", activeTenantId)
    .single();
  if (partnerError || !partner) return NextResponse.json({ error: "Partner not found" }, { status: 404 });

  const token = generateToken();
  const tokenHash = sha256(token);

  const { data, error } = await supabase
    .from("partner_api_keys")
    .insert({
      tenant_id: activeTenantId,
      partner_id: parsed.data.partner_id,
      key_name: parsed.data.key_name,
      api_key_hash: tokenHash,
      status: "active",
    })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await writeAuditLog({
    tenantId: activeTenantId,
    actorUserId: user.id,
    action: "partner_api_key.create",
    entityType: "partner_api_key",
    entityId: data.id,
    metadata: { partner_id: parsed.data.partner_id, key_name: parsed.data.key_name },
  });

  return NextResponse.json({
    data: {
      id: data.id,
      partner_id: data.partner_id,
      key_name: data.key_name,
      created_at: data.created_at,
      api_key: token,
    },
  });
}
