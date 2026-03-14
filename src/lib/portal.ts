import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/tenant";

export async function getPortalContext() {
  const { activeTenantId } = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  if (!activeTenantId) {
    return { tenantId: null, accountId: null, subscriptionIds: [] as string[] };
  }

  const { data: account } = await supabase
    .from("accounts")
    .select("id")
    .eq("tenant_id", activeTenantId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const { data: subs } = account
    ? await supabase
        .from("subscriptions")
        .select("id")
        .eq("tenant_id", activeTenantId)
        .eq("account_id", account.id)
    : { data: [] as { id: string }[] };

  return {
    tenantId: activeTenantId,
    accountId: account?.id ?? null,
    subscriptionIds: (subs || []).map((s) => s.id),
  };
}
