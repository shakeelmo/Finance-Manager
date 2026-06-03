"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "@/components/AppShell";
import { MetricCard, PageHeader, StatusPill } from "@/components/ui";
import { formatSAR } from "@/lib/format";

const fallback = {
  metrics: {
    currentCashBalance: 144705,
    totalIncome: 103750,
    totalExpenses: 21620,
    totalPurchases: 22425,
    totalInvestments: 15000,
    profitLoss: 59705,
    vatPayable: 1680,
  },
  monthlyCashFlow: [
    { month: "2026-01", inflow: 100000, outflow: 0, closing: 100000 },
    { month: "2026-02", inflow: 75000, outflow: 0, closing: 175000 },
    { month: "2026-03", inflow: 28750, outflow: 15870, closing: 187880 },
    { month: "2026-04", inflow: 0, outflow: 43175, closing: 144705 },
  ],
  expenseByCategory: [
    { name: "RENT", amount: 13800 },
    { name: "MARKETING", amount: 5750 },
    { name: "SOFTWARE_SUBSCRIPTIONS", amount: 2070 },
  ],
  outstandingInvoices: [] as Array<{ id: string; invoiceNumber: string; totalIncludingVat: string; paymentStatus: string }>,
  unpaidPurchases: [] as Array<{ id: string; itemService: string; totalAmount: string }>,
};

const palette = ["#047857", "#2563eb", "#d97706", "#be123c", "#52525b"];
const exportKinds = [
  { value: "money_received", label: "Money Received" },
  { value: "investments", label: "Investments" },
  { value: "salary_paid", label: "Salary Paid" },
  { value: "expenses", label: "Expenses" },
  { value: "purchases", label: "Purchases" },
  { value: "cash_flow", label: "Cash Flow Ledger" },
] as const;

type DashboardData = typeof fallback & {
  company?: { name: string; vatNumber: string };
};

export function DashboardClient({ reportsMode = false }: { reportsMode?: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<DashboardData>(fallback);
  const [authHint, setAuthHint] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [exportKind, setExportKind] = useState<(typeof exportKinds)[number]["value"]>("money_received");
  const [exportFormat, setExportFormat] = useState<"csv" | "pdf">("csv");
  const [exportFrom, setExportFrom] = useState(`${new Date().getFullYear()}-01-01`);
  const [exportTo, setExportTo] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    queueMicrotask(() => setMounted(true));
    fetch(reportsMode ? "/api/reports" : "/api/dashboard")
      .then((response) => {
        if (response.status === 401) {
          setAuthHint(true);
          router.replace("/login");
        }
        if (!response.ok) throw new Error("Dashboard fetch failed");
        return response.json();
      })
      .then((json) => setData(json))
      .catch(() => setData(fallback));
  }, [reportsMode, router]);

  const metrics = data.metrics;
  const expenseData = useMemo(
    () =>
      data.expenseByCategory.map((item) => ({
        name: item.name.replaceAll("_", " "),
        amount: Number(item.amount),
      })),
    [data.expenseByCategory],
  );

  return (
    <AppShell>
      <PageHeader
        title={reportsMode ? "Reports" : "Dashboard"}
        kicker={data.company?.name ?? "Saudi Startup Finance Manager"}
        actions={
          authHint ? (
            <a className="rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white" href="/login">
              Sign in
            </a>
          ) : null
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Current cash balance" value={metrics.currentCashBalance} tone="green" />
        <MetricCard label="Total income" value={metrics.totalIncome} tone="blue" />
        <MetricCard label="Total expenses" value={metrics.totalExpenses} tone="amber" />
        <MetricCard label="Profit / loss" value={metrics.profitLoss} tone={Number(metrics.profitLoss) >= 0 ? "green" : "rose"} />
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_0.8fr]">
        <div className="rounded-md border border-zinc-200 bg-white p-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Monthly cash flow</h2>
            <StatusPill value={`VAT payable ${formatSAR(metrics.vatPayable)}`} />
          </div>
          <div className="h-72">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlyCashFlow}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value) => formatSAR(value)} />
                  <Bar dataKey="inflow" name="Inflow" fill="#047857" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outflow" name="Outflow" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : null}
          </div>
        </div>

        <div className="rounded-md border border-zinc-200 bg-white p-4">
          <h2 className="mb-4 text-base font-semibold">Expense by category</h2>
          <div className="h-72">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={expenseData} dataKey="amount" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                    {expenseData.map((_, index) => (
                      <Cell key={index} fill={palette[index % palette.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatSAR(value)} />
                </PieChart>
              </ResponsiveContainer>
            ) : null}
          </div>
        </div>
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-3">
        <MetricCard label="Total purchases" value={metrics.totalPurchases} />
        <MetricCard label="Total investments" value={metrics.totalInvestments} />
        <MetricCard label="VAT payable / receivable" value={metrics.vatPayable} tone={Number(metrics.vatPayable) >= 0 ? "amber" : "green"} />
      </section>

      {reportsMode ? (
        <>
          <section className="mt-5 rounded-md border border-zinc-200 bg-white p-4">
            <div className="mb-4">
              <h2 className="text-base font-semibold">Export Reports</h2>
              <p className="text-sm text-zinc-500">Download filtered reports for money received, investments, salaries paid, expenses, purchases, and cash flow.</p>
            </div>
            <div className="grid gap-3 lg:grid-cols-[1.2fr_0.8fr_0.8fr_0.7fr_auto]">
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-zinc-700">Report type</span>
                <select value={exportKind} onChange={(event) => setExportKind(event.target.value as (typeof exportKinds)[number]["value"])} className="h-10 rounded-md border border-zinc-200 bg-white px-3 outline-none focus:border-emerald-600">
                  {exportKinds.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-zinc-700">From</span>
                <input type="date" value={exportFrom} onChange={(event) => setExportFrom(event.target.value)} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600" />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-zinc-700">To</span>
                <input type="date" value={exportTo} onChange={(event) => setExportTo(event.target.value)} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600" />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-zinc-700">Format</span>
                <select value={exportFormat} onChange={(event) => setExportFormat(event.target.value as "csv" | "pdf")} className="h-10 rounded-md border border-zinc-200 bg-white px-3 outline-none focus:border-emerald-600">
                  <option value="csv">CSV</option>
                  <option value="pdf">PDF</option>
                </select>
              </label>
              <div className="flex items-end">
                <Link
                  href={`/api/reports/export?kind=${exportKind}&format=${exportFormat}&from=${exportFrom}&to=${exportTo}`}
                  className="inline-flex h-10 items-center justify-center rounded-md bg-zinc-950 px-4 text-sm font-medium text-white"
                >
                  Export
                </Link>
              </div>
            </div>
          </section>

          <section className="mt-5 rounded-md border border-zinc-200 bg-white p-4">
            <h2 className="text-base font-semibold">Outstanding items</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-medium text-zinc-600">Outstanding invoices</p>
              <div className="space-y-2 text-sm">
                {data.outstandingInvoices.length ? data.outstandingInvoices.map((invoice) => (
                  <div key={invoice.id} className="flex items-center justify-between rounded-md border border-zinc-200 px-3 py-2">
                    <span>{invoice.invoiceNumber}</span>
                    <span>{formatSAR(invoice.totalIncludingVat)}</span>
                  </div>
                )) : <p className="text-zinc-500">None</p>}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-zinc-600">Unpaid bills</p>
              <div className="space-y-2 text-sm">
                {data.unpaidPurchases.length ? data.unpaidPurchases.map((purchase) => (
                  <div key={purchase.id} className="flex items-center justify-between rounded-md border border-zinc-200 px-3 py-2">
                    <span>{purchase.itemService}</span>
                    <span>{formatSAR(purchase.totalAmount)}</span>
                  </div>
                )) : <p className="text-zinc-500">None</p>}
              </div>
            </div>
            </div>
          </section>
        </>
      ) : null}
    </AppShell>
  );
}
