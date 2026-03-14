import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getAuthContext() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) return { user: null, memberships: [], activeTenantId: null as string | null };

  const { data: memberships, error: membershipsError } = await supabase
    .from("tenant_memberships")
    .select("tenant_id, role, status")
    .eq("user_id", user.id)
    .eq("status", "active");

  if (membershipsError) throw membershipsError;

  const activeTenantId =
    (user.user_metadata?.active_tenant_id as string | undefined) ??
    memberships?.[0]?.tenant_id ??
    null;

  return {
    user,
    memberships: memberships ?? [],
    activeTenantId,
  };
}

