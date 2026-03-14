import PortalShell from "@/components/admin/portal-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPortalContext } from "@/lib/portal";

export default async function PortalUsagePage() {
  const supabase = await createSupabaseServerClient();
  const ctx = await getPortalContext();

  const { data } =
    ctx.tenantId && ctx.subscriptionIds.length
      ? await supabase
          .from("usage_records")
          .select("id, service_type, quantity, unit_type, billable_amount, currency, processed_at")
          .eq("tenant_id", ctx.tenantId)
          .in("subscription_id", ctx.subscriptionIds)
          .order("processed_at", { ascending: false })
          .limit(100)
      : { data: [] };

  return (
    <PortalShell title="Usage Details">
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="text-left text-slate-300">
            <tr>
              <th className="px-3 py-2">Service</th>
              <th className="px-3 py-2">Quantity</th>
              <th className="px-3 py-2">Charge</th>
              <th className="px-3 py-2">Time</th>
            </tr>
          </thead>
          <tbody>
            {(data || []).map((row) => (
              <tr key={row.id} className="border-t border-white/10 text-slate-100">
                <td className="px-3 py-2 uppercase">{row.service_type}</td>
                <td className="px-3 py-2">
                  {row.quantity} {row.unit_type}
                </td>
                <td className="px-3 py-2">
                  {row.billable_amount} {row.currency}
                </td>
                <td className="px-3 py-2">{new Date(row.processed_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PortalShell>
  );
}
