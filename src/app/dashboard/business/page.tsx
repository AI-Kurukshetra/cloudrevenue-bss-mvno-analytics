import AdminShell from "@/components/admin/admin-shell";
import { getAuthContext } from "@/lib/auth/tenant";
import { buildPlatformOverview } from "@/lib/platform/overview";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function BusinessPage() {
  const { activeTenantId } = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  const overview = activeTenantId
    ? await buildPlatformOverview(supabase, activeTenantId)
    : null;

  if (!overview) {
    return (
      <AdminShell title="Business Ops">
        <p className="text-slate-300">Tenant mapping is required to load business operations metrics.</p>
      </AdminShell>
    );
  }

  return (
    <AdminShell title="Business Ops">
      <div className="grid gap-4 xl:grid-cols-4">
        {overview.metrics.map((metric) => (
          <div key={metric.code} className="rounded-xl border border-cyan-950/40 bg-slate-950/55 p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{metric.name}</p>
            <p className="mt-3 text-2xl font-semibold text-white">
              {metric.value}
              <span className="ml-1 text-sm text-slate-400">{metric.unit}</span>
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Source: {metric.source} | Coverage: {metric.status}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-900 bg-slate-950/45 p-4">
          <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Commercial Snapshot</p>
          <div className="mt-4 space-y-3 text-sm text-slate-200">
            <p>Active subscriptions: {overview.businessStats.activeSubscriptions}</p>
            <p>Total subscriptions: {overview.businessStats.totalSubscriptions}</p>
            <p>Invoice revenue: {overview.businessStats.invoiceRevenue} USD</p>
            <p>Successful payment value: {overview.businessStats.successfulPaymentValue} USD</p>
            <p>Transaction volume: {overview.businessStats.transactionVolume}</p>
            <p>Settlement volume: {overview.businessStats.settlementTransactionVolume} USD</p>
            <p>High-risk fraud alerts: {overview.businessStats.highRiskFraudAlerts}</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-900 bg-slate-950/45 p-4 lg:col-span-2">
          <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Tiered Pricing Model</p>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {overview.platformTiers.map((tier) => (
              <div key={tier.name} className="rounded-xl border border-white/8 bg-slate-900/60 p-4">
                <p className="text-lg font-semibold text-white">{tier.name}</p>
                <p className="mt-1 text-sm text-cyan-300">{tier.pricingModel}</p>
                <p className="mt-2 text-sm text-slate-300">{tier.commercialAnchor}</p>
                <ul className="mt-3 space-y-2 text-sm text-slate-200">
                  {tier.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-900 bg-slate-950/45 p-4">
          <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Monetization Coverage</p>
          <div className="mt-4 space-y-3">
            {overview.monetizationStrategies.map((strategy) => (
              <div key={strategy.code} className="rounded-lg border border-white/8 bg-slate-900/55 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium text-white">{strategy.name}</p>
                  <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2 py-1 text-xs uppercase tracking-[0.14em] text-cyan-300">
                    {strategy.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-300">{strategy.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-slate-900 bg-slate-950/45 p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Add-ons & Services</p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div>
                <p className="mb-2 text-sm font-semibold text-white">Add-on Modules</p>
                <ul className="space-y-2 text-sm text-slate-300">
                  {overview.addonModules.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold text-white">Professional Services</p>
                <ul className="space-y-2 text-sm text-slate-300">
                  {overview.professionalServices.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-900 bg-slate-950/45 p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-400">MVP, Market, and GTM</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <p className="mb-2 text-sm font-semibold text-white">MVP Scope</p>
                <ul className="space-y-2 text-sm text-slate-300">
                  {overview.mvpScopeNotes.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold text-white">Go-to-Market Notes</p>
                <ul className="space-y-2 text-sm text-slate-300">
                  {overview.goToMarketNotes.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-slate-900 bg-slate-950/45 p-4">
        <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Competitive Landscape</p>
        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          {overview.competitiveLandscape.map((entry) => (
            <div key={entry.name} className="rounded-lg border border-white/8 bg-slate-900/55 p-4">
              <p className="font-semibold text-white">{entry.name}</p>
              <p className="mt-1 text-sm text-cyan-300">{entry.players}</p>
              <p className="mt-3 text-sm text-slate-300">{entry.position}</p>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
