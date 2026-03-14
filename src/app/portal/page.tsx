import PortalShell from "@/components/admin/portal-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPortalContext } from "@/lib/portal";

async function count(supabase: any, table: string, filter: { key: string; value: string }[]) {
  let q = supabase.from(table).select("*", { count: "exact", head: true });
  for (const f of filter) q = q.eq(f.key, f.value);
  const { count } = await q;
  return count ?? 0;
}

export default async function PortalPage() {
  const supabase = await createSupabaseServerClient();
  const ctx = await getPortalContext();

  const [invoices, payments, usage] =
    ctx.tenantId && ctx.accountId
      ? await Promise.all([
          count(supabase, "invoices", [
            { key: "tenant_id", value: ctx.tenantId },
            { key: "account_id", value: ctx.accountId },
          ]),
          count(supabase, "payments", [
            { key: "tenant_id", value: ctx.tenantId },
            { key: "account_id", value: ctx.accountId },
          ]),
          count(supabase, "usage_records", [{ key: "tenant_id", value: ctx.tenantId }]),
        ])
      : [0, 0, 0];

  return (
    <PortalShell title="Self-Service Dashboard">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
          <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Invoices</p>
          <p className="mt-2 text-3xl font-semibold text-white">{invoices}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
          <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Payments</p>
          <p className="mt-2 text-3xl font-semibold text-white">{payments}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
          <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Usage Events</p>
          <p className="mt-2 text-3xl font-semibold text-white">{usage}</p>
        </div>
      </div>
    </PortalShell>
  );
}
