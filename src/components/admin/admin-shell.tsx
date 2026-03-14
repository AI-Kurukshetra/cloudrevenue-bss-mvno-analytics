"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import CloudRevenueLogo from "@/components/brand/cloudrevenue-logo";
import {
  BellIcon,
  BoxIcon,
  ChartIcon,
  CreditCardIcon,
  CurrencyIcon,
  DatabaseIcon,
  DocumentIcon,
  GlobeIcon,
  GridIcon,
  LinkIcon,
  MegaphoneIcon,
  ReceiptIcon,
  RefreshIcon,
  ShieldIcon,
  SimIcon,
  SupportIcon,
  TicketIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/ui/icons";

const navSections = [
  {
    title: "Core Ops",
    items: [
      { href: "/dashboard", label: "Overview", icon: GridIcon },
      { href: "/dashboard/customers", label: "Customers", icon: UsersIcon },
      { href: "/dashboard/accounts", label: "Accounts", icon: WalletIcon },
      { href: "/dashboard/subscriptions", label: "Subscriptions", icon: SimIcon },
      { href: "/dashboard/support", label: "Support", icon: SupportIcon },
    ],
  },
  {
    title: "Commercial",
    items: [
      { href: "/dashboard/business", label: "Business Ops", icon: ChartIcon },
      { href: "/dashboard/catalog", label: "Catalog", icon: BoxIcon },
      { href: "/dashboard/campaigns", label: "Campaigns", icon: MegaphoneIcon },
      { href: "/dashboard/prepaid", label: "Prepaid", icon: CreditCardIcon },
      { href: "/dashboard/credit", label: "Credit", icon: WalletIcon },
      { href: "/dashboard/tax", label: "Tax Rules", icon: ReceiptIcon },
      { href: "/dashboard/currency", label: "Currency", icon: CurrencyIcon },
    ],
  },
  {
    title: "Billing",
    items: [
      { href: "/dashboard/usage", label: "Usage CDRs", icon: DatabaseIcon },
      { href: "/dashboard/invoices", label: "Invoices", icon: DocumentIcon },
      { href: "/dashboard/payments", label: "Payments", icon: CreditCardIcon },
      { href: "/dashboard/ar", label: "AR/Dunning", icon: RefreshIcon },
      { href: "/dashboard/revenue", label: "Revenue Rec", icon: ChartIcon },
    ],
  },
  {
    title: "Control",
    items: [
      { href: "/dashboard/fraud", label: "Fraud", icon: ShieldIcon },
      { href: "/dashboard/assurance", label: "Assurance", icon: ChartIcon },
      { href: "/dashboard/settlements", label: "Settlements", icon: ReceiptIcon },
      { href: "/dashboard/inventory", label: "Inventory", icon: SimIcon },
      { href: "/dashboard/partners", label: "Partners", icon: LinkIcon },
      { href: "/dashboard/audit", label: "Audit", icon: DocumentIcon },
      { href: "/dashboard/notifications", label: "Notifications", icon: BellIcon },
      { href: "/portal", label: "Subscriber Portal", icon: GlobeIcon },
    ],
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname.startsWith(href);
}

export default function AdminShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const activeItem =
    navSections
      .flatMap((section) => section.items)
      .sort((a, b) => b.href.length - a.href.length)
      .find((item) => isActive(pathname, item.href)) ?? navSections[0].items[0];
  const HeaderIcon = activeItem.icon;

  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto grid w-full max-w-[1800px] gap-4 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside
          className={`glass-panel fixed inset-y-4 left-4 z-30 w-[280px] p-4 transition duration-300 lg:static lg:inset-auto lg:w-auto ${
            menuOpen ? "translate-x-0" : "-translate-x-[120%] lg:translate-x-0"
          }`}
        >
          <div className="mb-4 flex items-center justify-between">
            <CloudRevenueLogo subtitle="MVNO Control Center" compact />
            <button
              onClick={() => setMenuOpen(false)}
              className="rounded-md border border-slate-600 px-2 py-1 text-xs text-slate-200 lg:hidden"
            >
              Close
            </button>
          </div>

          <div className="space-y-4">
            {navSections.map((section, sectionIndex) => (
              <div key={section.title} className="animate-fade-up" style={{ animationDelay: `${sectionIndex * 70}ms` }}>
                <p className="mb-2 text-[10px] uppercase tracking-[0.28em] text-slate-400">{section.title}</p>
                <div className="grid gap-1">
                  {section.items.map((item) => {
                    const active = isActive(pathname, item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                          active
                            ? "bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold text-white shadow-[0_10px_30px_rgba(7,87,180,0.25)]"
                            : "text-slate-200 hover:bg-slate-800/60"
                        }`}
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        <section className="min-w-0 space-y-4">
          <header className="glass-panel animate-fade-up px-4 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-400/15 bg-cyan-400/8 text-cyan-300">
                  <HeaderIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.34em] text-cyan-300/80">CloudRevenue Workspace</p>
                  <h1 className="text-2xl font-bold text-white sm:text-3xl">{title}</h1>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setMenuOpen(true)}
                  className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-200 lg:hidden"
                >
                  Menu
                </button>
                <form action="/auth/signout" method="post">
                  <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-slate-900/20">
                    Sign out
                  </button>
                </form>
              </div>
            </div>
          </header>

          <section className="glass-panel animate-fade-up min-w-0 px-4 py-4 sm:px-6 sm:py-6">{children}</section>
        </section>
      </div>

      {menuOpen ? (
        <button
          className="fixed inset-0 z-20 bg-slate-900/35 lg:hidden"
          aria-label="Close menu overlay"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}
    </main>
  );
}
