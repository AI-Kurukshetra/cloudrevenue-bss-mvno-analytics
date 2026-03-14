import PortalShell from "@/components/admin/portal-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/tenant";

export default async function PortalProfilePage() {
  const supabase = await createSupabaseServerClient();
  const { user, memberships, activeTenantId } = await getAuthContext();

  const { data: tenant } = activeTenantId
    ? await supabase.from("tenants").select("name, code, default_currency, timezone").eq("id", activeTenantId).single()
    : { data: null };

  return (
    <PortalShell title="Profile">
      <div className="space-y-3 text-slate-200">
        <p>
          <span className="text-slate-400">Email:</span> {user?.email}
        </p>
        <p>
          <span className="text-slate-400">User ID:</span> {user?.id}
        </p>
        <p>
          <span className="text-slate-400">Active Tenant:</span> {tenant?.name || "Not assigned"}
        </p>
        <p>
          <span className="text-slate-400">Tenant Code:</span> {tenant?.code || "-"}
        </p>
        <p>
          <span className="text-slate-400">Currency / Timezone:</span> {tenant?.default_currency || "-"} / {tenant?.timezone || "-"}
        </p>
        <p>
          <span className="text-slate-400">Roles:</span> {memberships.map((m) => m.role).join(", ") || "-"}
        </p>
      </div>
    </PortalShell>
  );
}
