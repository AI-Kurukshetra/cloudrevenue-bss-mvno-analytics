"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const links = [
  { href: "/portal", label: "Overview" },
  { href: "/portal/usage", label: "Usage" },
  { href: "/portal/invoices", label: "Invoices" },
  { href: "/portal/payments", label: "Payments" },
  { href: "/portal/profile", label: "Profile" },
  { href: "/dashboard", label: "Back to Admin" },
];

export default function PortalShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-[1200px] space-y-4">
        <header className="glass-panel px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-[0.34em] text-cyan-300/80">CloudRevenue Subscriber</p>
              <h1 className="text-2xl font-bold text-white sm:text-3xl">{title}</h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setOpen((v) => !v)}
                className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-200 md:hidden"
              >
                Menu
              </button>
              <form action="/auth/signout" method="post">
                <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">Sign out</button>
              </form>
            </div>
          </div>
          <nav className={`${open ? "mt-4 grid" : "hidden"} gap-2 md:mt-4 md:grid md:grid-cols-3 lg:grid-cols-6`}>
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-2 text-sm transition ${
                  pathname === link.href || pathname.startsWith(`${link.href}/`)
                    ? "bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold text-white"
                    : "bg-slate-900/70 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </header>

        <section className="glass-panel px-4 py-4 sm:px-6 sm:py-6">{children}</section>
      </div>
    </main>
  );
}
