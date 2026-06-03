"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, LogIn } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setMessage("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(data.error ?? "Login failed");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f8f6] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-3rem)] max-w-6xl overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex flex-col justify-between bg-zinc-950 px-6 py-8 text-white sm:px-8 lg:px-10">
          <div>
            <div className="inline-flex rounded-lg border border-white/15 bg-white/10 p-3">
              <Image src="/smartuniit-logo.png" alt="Smart Universe Com and IT" width={140} height={90} className="h-14 w-auto object-contain" priority />
            </div>
            <div className="mt-8 max-w-md">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-300">Smart Universe Com &amp; IT</p>
              <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">Saudi Startup Finance Manager</h1>
              <p className="mt-4 text-sm leading-6 text-zinc-300 sm:text-base">
                Track capital, expenses, purchases, salaries, VAT, invoices, approvals, and audit logs in one finance workspace designed for Saudi operations.
              </p>
            </div>
          </div>

          <div className="mt-10 grid gap-3 text-sm text-zinc-200 sm:grid-cols-2">
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <p className="font-medium text-white">Mobile ready</p>
              <p className="mt-1 text-zinc-300">Works cleanly on Android and iPhone screens for daily approvals and finance entry.</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <p className="font-medium text-white">Owner controls</p>
              <p className="mt-1 text-zinc-300">Manage users, passwords, receipts, reports, and financial change logs from one place.</p>
            </div>
          </div>
        </section>

        <section className="flex items-center px-5 py-8 sm:px-8 lg:px-10">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-6">
              <p className="text-sm font-medium uppercase tracking-[0.12em] text-emerald-700">Secure Access</p>
              <h2 className="mt-2 text-2xl font-semibold text-zinc-950">Sign in to continue</h2>
              <p className="mt-2 text-sm text-zinc-500">Use your assigned owner, accountant, manager, or viewer credentials.</p>
            </div>

            <form onSubmit={submit} className="grid gap-4">
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-zinc-700">Email</span>
                <input
                  value={email}
                  disabled={submitting}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  autoComplete="email"
                  className="h-11 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100"
                />
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-zinc-700">Password</span>
                <input
                  value={password}
                  disabled={submitting}
                  onChange={(event) => setPassword(event.target.value)}
                  type="password"
                  autoComplete="current-password"
                  className="h-11 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100"
                />
              </label>
              {message ? <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{message}</p> : null}
              <button type="submit" disabled={submitting} className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-zinc-950 px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-zinc-500">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Signing in..." : "Sign in"}
              </button>
            </form>

            <div className="mt-5 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
              <div className="flex items-start gap-2">
                <ChevronRight className="mt-0.5 h-4 w-4 text-emerald-700" aria-hidden="true" />
                <p>For security, owner users can create accounts, reset passwords, and review action logs directly inside the app after sign-in.</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
