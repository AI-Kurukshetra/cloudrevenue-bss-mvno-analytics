import PortalShell from "@/components/admin/portal-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPortalContext } from "@/lib/portal";

export default async function PortalInvoicesPage() {
  const supabase = await createSupabaseServerClient();
  const ctx = await getPortalContext();

  const { data } =
    ctx.tenantId && ctx.accountId
      ? await supabase
          .from("invoices")
          .select("id, invoice_number, status, total_due, currency, due_date, period_start, period_end")
          .eq("tenant_id", ctx.tenantId)
          .eq("account_id", ctx.accountId)
          .order("created_at", { ascending: false })
      : { data: [] };

  return (
    <PortalShell title="My Invoices">
      <div className="space-y-3">
        {(data || []).map((inv) => (
          <div key={inv.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
            <p className="text-sm text-slate-300">{inv.invoice_number}</p>
            <p className="mt-1 text-xl font-semibold text-white">
              {inv.total_due} {inv.currency}
            </p>
            <p className="mt-1 text-sm text-slate-300">
              {inv.period_start} to {inv.period_end} | Due: {inv.due_date} | Status: {inv.status}
            </p>
          </div>
        ))}
      </div>
    </PortalShell>
  );
}
