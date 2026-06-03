"use client";

import { Brand } from "@/components/Brand";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowDownCircle,
  BarChart3,
  Building2,
  FileText,
  Landmark,
  LayoutDashboard,
  LogOut,
  Logs,
  ReceiptText,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Menu,
  TrendingUp,
  Users,
  WalletCards,
  X,
} from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/company-setup", label: "Company Setup", icon: Building2 },
  { href: "/money-received", label: "Money Received", icon: ArrowDownCircle },
  { href: "/expenses", label: "Expenses", icon: ReceiptText },
  { href: "/purchases", label: "Purchases", icon: ShoppingCart },
  { href: "/investments", label: "Investments", icon: TrendingUp },
  { href: "/invoices", label: "Invoices", icon: FileText },
  { href: "/vat-reports", label: "VAT Reports", icon: Landmark },
  { href: "/cash-flow-ledger", label: "Cash Flow Ledger", icon: WalletCards },
  { href: "/vendors", label: "Vendors", icon: Users },
  { href: "/customers", label: "Customers", icon: ShieldCheck },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/logs", label: "Logs", icon: Logs },
  { href: "/settings", label: "Settings", icon: Settings },
];

type User = {
  name: string;
  email: string;
  role: string;
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((response) => response.json())
      .then((data) => setUser(data.user))
      .catch(() => setUser(null));
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setMobileNavOpen(false);
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-zinc-950">
      <aside className="fixed inset-y-0 left-0 hidden w-72 border-r border-zinc-200 bg-white lg:block">
        <div className="flex h-20 items-center border-b border-zinc-200 px-5">
          <Brand />
        </div>
        <nav className="flex h-[calc(100vh-5rem)] flex-col justify-between overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {navItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition ${
                    active ? "bg-emerald-50 text-emerald-800" : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
          <div className="border-t border-zinc-200 pt-4">
            {user ? (
              <div className="space-y-3 px-3">
                <div>
                  <p className="truncate text-sm font-medium">{user.name}</p>
                  <p className="truncate text-xs text-zinc-500">{user.role.replaceAll("_", " ")}</p>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="flex w-full items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-50"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : (
              <Link href="/login" className="mx-3 block rounded-md bg-zinc-950 px-3 py-2 text-center text-sm font-medium text-white">
                Sign in
              </Link>
            )}
          </div>
        </nav>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="grid h-10 w-10 place-items-center rounded-md border border-zinc-200 bg-white"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <Brand compact />
            {user ? (
              <button type="button" onClick={logout} className="grid h-10 w-10 place-items-center rounded-md border border-zinc-200 bg-white" title="Sign out">
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <Link href="/login" className="rounded-md bg-zinc-950 px-3 py-2 text-sm text-white">
                Sign in
              </Link>
            )}
          </div>
          <div className="border-t border-zinc-100 px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] text-zinc-500">
            {navItems.find((item) => item.href === pathname)?.label ?? "Finance Manager"}
          </div>
        </header>
        {mobileNavOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button type="button" className="absolute inset-0 bg-zinc-950/35" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />
            <aside className="absolute inset-y-0 left-0 flex w-[86vw] max-w-sm flex-col bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-4">
                <Brand />
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="grid h-10 w-10 place-items-center rounded-md border border-zinc-200"
                  aria-label="Close navigation"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-3 py-4">
                <div className="space-y-1">
                  {navItems.map((item) => {
                    const active = pathname === item.href;
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-3 rounded-md px-3 py-3 text-sm transition ${
                          active ? "bg-emerald-50 text-emerald-800" : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </nav>
              <div className="border-t border-zinc-200 p-4">
                {user ? (
                  <div className="space-y-3">
                    <div>
                      <p className="truncate text-sm font-medium">{user.name}</p>
                      <p className="truncate text-xs text-zinc-500">{user.email}</p>
                      <p className="truncate text-xs text-zinc-500">{user.role.replaceAll("_", " ")}</p>
                    </div>
                    <button
                      type="button"
                      onClick={logout}
                      className="flex w-full items-center justify-center gap-2 rounded-md border border-zinc-200 px-3 py-2.5 text-sm text-zinc-700"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Sign out
                    </button>
                  </div>
                ) : (
                  <Link href="/login" className="block rounded-md bg-zinc-950 px-3 py-2.5 text-center text-sm font-medium text-white">
                    Sign in
                  </Link>
                )}
              </div>
            </aside>
          </div>
        ) : null}
        <main className="mx-auto min-h-screen max-w-7xl px-4 py-5 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
