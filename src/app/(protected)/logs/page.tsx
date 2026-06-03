"use client";

import { AppShell } from "@/components/AppShell";
import { EmptyState, PageHeader, StatusPill } from "@/components/ui";
import { titleize } from "@/lib/format";
import { FormEvent, useEffect, useMemo, useState } from "react";

type AuditLogItem = {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
};

const actionOptions = ["", "CREATE", "UPDATE", "DELETE", "APPROVE", "REJECT", "REVERSE", "LOGIN"];

function jsonPreview(value: unknown) {
  if (value === null || value === undefined) return "-";
  return JSON.stringify(value, null, 2);
}

export default function LogsPage() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (action) params.set("action", action);
    if (entityType) params.set("entityType", entityType);
    params.set("pageSize", "100");
    return params.toString();
  }, [action, entityType, query]);

  async function load() {
    setLoading(true);
    const response = await fetch(`/api/audit-logs?${queryString}`);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(data.error ?? "Could not load logs");
      setItems([]);
      setLoading(false);
      return;
    }
    setItems(data.items ?? []);
    setMessage("");
    setLoading(false);
  }

  useEffect(() => {
    load().catch(() => {
      setLoading(false);
      setMessage("Could not load logs");
    });
  }, [queryString]);

  const entityTypeOptions = Array.from(new Set(items.map((item) => item.entityType))).sort();

  return (
    <AppShell>
      <PageHeader title="Logs" kicker="Audit trail" />

      <div className="mb-4 flex flex-col gap-2 rounded-md border border-zinc-200 bg-white p-3 sm:flex-row sm:items-center">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="h-10 flex-1 rounded-md border border-zinc-200 px-3 text-sm outline-none focus:border-emerald-600"
          placeholder="Search by user, entity, or record id"
        />
        <select value={action} onChange={(event) => setAction(event.target.value)} className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-emerald-600">
          {actionOptions.map((option) => (
            <option key={option || "all"} value={option}>
              {option ? titleize(option) : "All actions"}
            </option>
          ))}
        </select>
        <select value={entityType} onChange={(event) => setEntityType(event.target.value)} className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-emerald-600">
          <option value="">All entities</option>
          {entityTypeOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      {message ? <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">{message}</div> : null}

      <div className="overflow-hidden rounded-md border border-zinc-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm">
            <thead className="bg-zinc-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Time</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">User</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Action</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Entity</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Record</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {items.map((item) => (
                <tr key={item.id} className="align-top hover:bg-zinc-50">
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-700">{new Date(item.createdAt).toLocaleString("en-SA")}</td>
                  <td className="px-4 py-3 text-zinc-700">
                    <div className="font-medium">{item.user?.name ?? "System"}</div>
                    <div className="text-xs text-zinc-500">{item.user?.email ?? "-"}</div>
                  </td>
                  <td className="px-4 py-3"><StatusPill value={item.action} /></td>
                  <td className="px-4 py-3 text-zinc-700">{item.entityType}</td>
                  <td className="px-4 py-3 font-mono text-xs text-zinc-600">{item.entityId ?? "-"}</td>
                  <td className="px-4 py-3">
                    <details className="rounded-md border border-zinc-200 bg-zinc-50 p-2">
                      <summary className="cursor-pointer text-xs font-medium text-zinc-700">View</summary>
                      <div className="mt-3 grid gap-3 xl:grid-cols-2">
                        <div>
                          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Before</p>
                          <pre className="overflow-x-auto rounded-md bg-white p-3 text-xs text-zinc-700">{jsonPreview(item.before)}</pre>
                        </div>
                        <div>
                          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">After</p>
                          <pre className="overflow-x-auto rounded-md bg-white p-3 text-xs text-zinc-700">{jsonPreview(item.after)}</pre>
                        </div>
                        <div className="xl:col-span-2 grid gap-2 text-xs text-zinc-500 sm:grid-cols-2">
                          <div>IP: {item.ipAddress ?? "-"}</div>
                          <div className="truncate">Agent: {item.userAgent ?? "-"}</div>
                        </div>
                      </div>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!loading && items.length === 0 ? <div className="p-4"><EmptyState label="No logs found" /></div> : null}
        {loading ? <div className="p-4 text-sm text-zinc-500">Loading logs...</div> : null}
      </div>
    </AppShell>
  );
}
