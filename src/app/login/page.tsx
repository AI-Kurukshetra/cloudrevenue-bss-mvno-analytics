import CloudRevenueLogo from "@/components/brand/cloudrevenue-logo";
import LoginForm from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-10 sm:px-10">
      <div className="pointer-events-none absolute inset-0">
        <span className="highlight-orb highlight-orb-cyan left-[8%] top-[14%]" />
        <span className="highlight-orb highlight-orb-blue right-[10%] top-[18%]" />
        <span className="highlight-orb highlight-orb-cyan bottom-[14%] right-[24%]" />
        <span className="highlight-beam highlight-beam-a" />
        <span className="highlight-beam highlight-beam-b" />
        <span className="highlight-grid" />
        <span className="hero-square hero-square-xl -left-24 top-16" />
        <span className="hero-square hero-square-lg right-[-90px] top-1/3" />
        <span className="hero-square hero-square-md bottom-[-70px] left-1/3" />
        {Array.from({ length: 18 }).map((_, i) => (
          <span
            key={i}
            className="absolute rounded-md border border-cyan-300/15 bg-cyan-300/[0.03] animate-float-square"
            style={{
              width: `${24 + (i % 5) * 14}px`,
              height: `${24 + (i % 5) * 14}px`,
              left: `${5 + ((i * 13) % 90)}%`,
              top: `${8 + ((i * 17) % 82)}%`,
              animationDelay: `${i * 120}ms`,
              animationDuration: `${8 + (i % 6)}s`,
            }}
          />
        ))}
      </div>

      <div className="relative z-10 w-full max-w-5xl">
        <div className="login-frame glass-panel animate-fade-up grid overflow-hidden lg:grid-cols-[1.1fr_0.9fr]">
          <section className="relative border-b border-cyan-900/30 bg-gradient-to-br from-slate-950/90 via-slate-950/80 to-slate-900/70 p-8 lg:border-b-0 lg:border-r">
            <CloudRevenueLogo subtitle="Revenue orchestration for modern MVNOs" className="max-w-xl" />
            <h1 className="mt-4 text-4xl font-semibold leading-tight text-white sm:text-5xl">
              Telecom billing operations for MVNO teams
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300">
              Real-time charging, subscription lifecycle, invoicing, and payments in a single operations workspace.
            </p>
            <div className="mt-8 grid gap-3 text-sm text-slate-200 sm:grid-cols-3">
              <div className="rounded-lg border border-cyan-900/40 bg-slate-900/60 px-3 py-2">Multi-tenant</div>
              <div className="rounded-lg border border-cyan-900/40 bg-slate-900/60 px-3 py-2">Realtime Rating</div>
              <div className="rounded-lg border border-cyan-900/40 bg-slate-900/60 px-3 py-2">Revenue Ops</div>
            </div>
          </section>

          <section className="bg-slate-950/65 p-7 sm:p-8">
            <h2 className="mb-6 text-2xl font-semibold text-white">Sign in</h2>
            <LoginForm />
            <p className="mt-6 text-xs text-slate-400">
              Demo credentials: <span className="text-slate-200">demo@client.com / CloudRevenue@123</span>
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
