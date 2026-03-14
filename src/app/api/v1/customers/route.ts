import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const optionalText = (min: number, max: number) =>
  z.preprocess(
    (value) => {
      if (typeof value !== "string") return value;
      const trimmed = value.trim();
      return trimmed === "" ? undefined : trimmed;
    },
    z.string().min(min).max(max).optional()
  );

const createCustomerSchema = z.object({
  customer_type: z.enum(["individual", "business"]).default("individual"),
  full_name: optionalText(1, 120),
  business_name: optionalText(1, 120),
  email: z.preprocess(
    (value) => {
      if (typeof value !== "string") return value;
      const trimmed = value.trim();
      return trimmed === "" ? undefined : trimmed;
    },
    z.string().email().optional()
  ),
  phone: optionalText(6, 30),
});

function buildCustomerNumber() {
  const stamp = Date.now().toString().slice(-8);
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `CUST-${stamp}-${rand}`;
}

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .eq("tenant_id", activeTenantId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = await request.json();
  const parsed = createCustomerSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const customerType = parsed.data.customer_type;
  if (customerType === "individual" && !parsed.data.full_name) {
    return NextResponse.json({ error: "full_name is required for individual" }, { status: 400 });
  }
  if (customerType === "business" && !parsed.data.business_name) {
    return NextResponse.json({ error: "business_name is required for business" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("customers")
    .insert({
      tenant_id: activeTenantId,
      customer_number: buildCustomerNumber(),
      customer_type: customerType,
      full_name: parsed.data.full_name ?? null,
      business_name: parsed.data.business_name ?? null,
      email: parsed.data.email ?? null,
      phone: parsed.data.phone ?? null,
      status: "active",
      created_by: user.id,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data }, { status: 201 });
}
