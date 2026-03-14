import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/tenant";
import { buildPlatformOverview } from "@/lib/platform/overview";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const overview = await buildPlatformOverview(supabase, activeTenantId);
  return NextResponse.json({ tenant_id: activeTenantId, ...overview });
}
