"use client";

import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/ui";
import { Save } from "lucide-react";

type Company = {
  name: string;
  crNumber: string;
  vatNumber: string;
  address: string;
  openingCapital: string;
  fiscalYearStart: string;
  defaultVatRate: string;
  bankAccounts?: Array<{ id: string; name: string; bankName: string; iban: string; currentBalance: string }>;
};

const fallback: Company = {
  name: "SmartUniit Startup LLC",
  crNumber: "1010998877",
  vatNumber: "300123456700003",
  address: "King Fahd Road, Riyadh 12271, Saudi Arabia",
  openingCapital: "100000",
  fiscalYearStart: "2026-01-01",
  defaultVatRate: "15",
  bankAccounts: [],
};

export default function CompanySetupPage() {
  const [company, setCompany] = useState<Company>(fallback);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/company")
      .then((response) => response.json())
      .then((data) => {
        if (data.company) {
          setCompany({
            ...data.company,
            openingCapital: String(data.company.openingCapital ?? ""),
            defaultVatRate: String(data.company.defaultVatRate ?? ""),
            fiscalYearStart: data.company.fiscalYearStart?.slice(0, 10),
          });
        }
      })
      .catch(() => setCompany(fallback));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const body = {
        name: String(form.get("name")),
        crNumber: String(form.get("crNumber")),
        vatNumber: String(form.get("vatNumber")),
        address: String(form.get("address")),
        openingCapital: Number(form.get("openingCapital")),
        fiscalYearStart: String(form.get("fiscalYearStart")),
        defaultVatRate: Number(form.get("defaultVatRate")),
      };
      const response = await fetch("/api/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(data.error ?? "Save failed");
        return;
      }

      if (data.company) {
        setCompany({
          ...data.company,
          openingCapital: String(data.company.openingCapital ?? ""),
          defaultVatRate: String(data.company.defaultVatRate ?? ""),
          fiscalYearStart: data.company.fiscalYearStart?.slice(0, 10),
          bankAccounts: data.company.bankAccounts ?? company.bankAccounts ?? [],
        });
      }

      setMessage("Company saved");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <PageHeader title="Company Setup" kicker="Saudi entity profile" />
      {message ? <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">{message}</div> : null}
      <section className="grid gap-5 xl:grid-cols-[1fr_0.8fr]">
        <form onSubmit={submit} className="grid gap-4 rounded-md border border-zinc-200 bg-white p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-1 text-sm">
              <span className="font-medium text-zinc-700">Company name</span>
              <input name="name" value={company.name} onChange={(event) => setCompany((current) => ({ ...current, name: event.target.value }))} disabled={submitting} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="font-medium text-zinc-700">CR number</span>
              <input name="crNumber" value={company.crNumber} onChange={(event) => setCompany((current) => ({ ...current, crNumber: event.target.value }))} disabled={submitting} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="font-medium text-zinc-700">VAT number</span>
              <input name="vatNumber" value={company.vatNumber} onChange={(event) => setCompany((current) => ({ ...current, vatNumber: event.target.value }))} disabled={submitting} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="font-medium text-zinc-700">Fiscal year start</span>
              <input name="fiscalYearStart" type="date" value={company.fiscalYearStart} onChange={(event) => setCompany((current) => ({ ...current, fiscalYearStart: event.target.value }))} disabled={submitting} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="font-medium text-zinc-700">Opening capital</span>
              <input name="openingCapital" type="number" value={company.openingCapital} onChange={(event) => setCompany((current) => ({ ...current, openingCapital: event.target.value }))} disabled={submitting} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="font-medium text-zinc-700">Default VAT rate</span>
              <input name="defaultVatRate" type="number" value={company.defaultVatRate} onChange={(event) => setCompany((current) => ({ ...current, defaultVatRate: event.target.value }))} disabled={submitting} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
            </label>
          </div>
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-zinc-700">Address</span>
            <textarea name="address" value={company.address} onChange={(event) => setCompany((current) => ({ ...current, address: event.target.value }))} disabled={submitting} className="min-h-24 rounded-md border border-zinc-200 px-3 py-2 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
          </label>
          <button type="submit" disabled={submitting} className="inline-flex w-fit items-center gap-2 rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-emerald-400">
            <Save className="h-4 w-4" aria-hidden="true" />
            {submitting ? "Saving..." : "Save company"}
          </button>
        </form>

        <div className="rounded-md border border-zinc-200 bg-white p-5">
          <h2 className="mb-3 text-base font-semibold">Bank accounts</h2>
          <div className="space-y-3">
            {company.bankAccounts?.length ? company.bankAccounts.map((account) => (
              <div key={account.id} className="rounded-md border border-zinc-200 p-3 text-sm">
                <p className="font-medium">{account.name}</p>
                <p className="text-zinc-500">{account.bankName}</p>
                <p className="mt-2 font-mono text-xs text-zinc-600">{account.iban}</p>
              </div>
            )) : <p className="text-sm text-zinc-500">No bank accounts loaded.</p>}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
