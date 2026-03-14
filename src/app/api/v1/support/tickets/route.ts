import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/audit";

const ticketSchema = z.object({
  account_id: z.string().uuid().optional(),
  customer_id: z.string().uuid().optional(),
  subscription_id: z.string().uuid().optional(),
  subject: z.string().min(3).max(140),
  description: z.string().max(2000).optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
});

const updateSchema = z.object({
  ticket_id: z.string().uuid(),
  status: z.enum(["open", "in_progress", "resolved", "closed"]).optional(),
  assigned_to: z.string().uuid().nullable().optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
});

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("support_tickets")
    .select("*, accounts(account_number), customers(customer_number, full_name, business_name), subscriptions(msisdn)")
    .eq("tenant_id", activeTenantId)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  if (body?.ticket_id) {
    const parsedUpdate = updateSchema.safeParse(body);
    if (!parsedUpdate.success) return NextResponse.json({ error: parsedUpdate.error.flatten() }, { status: 400 });
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("support_tickets")
      .update({
        status: parsedUpdate.data.status,
        assigned_to: parsedUpdate.data.assigned_to,
        priority: parsedUpdate.data.priority,
      })
      .eq("id", parsedUpdate.data.ticket_id)
      .eq("tenant_id", activeTenantId)
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await writeAuditLog({
      tenantId: activeTenantId,
      actorUserId: user.id,
      action: "support_ticket.update",
      entityType: "support_ticket",
      entityId: data.id,
      metadata: { status: data.status, priority: data.priority },
    });
    return NextResponse.json({ data });
  }

  const parsed = ticketSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("support_tickets")
    .insert({
      tenant_id: activeTenantId,
      account_id: parsed.data.account_id ?? null,
      customer_id: parsed.data.customer_id ?? null,
      subscription_id: parsed.data.subscription_id ?? null,
      subject: parsed.data.subject,
      description: parsed.data.description ?? null,
      priority: parsed.data.priority,
      status: "open",
      created_by: user.id,
    })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await writeAuditLog({
    tenantId: activeTenantId,
    actorUserId: user.id,
    action: "support_ticket.create",
    entityType: "support_ticket",
    entityId: data.id,
    metadata: { subject: data.subject, priority: data.priority },
  });

  return NextResponse.json({ data }, { status: 201 });
}
