"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Download, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AttachmentManager } from "@/components/AttachmentManager";
import { EmptyState, PageHeader, StatusPill } from "@/components/ui";
import { formatSAR, titleize } from "@/lib/format";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "select" | "checkbox" | "textarea";
  options?: string[];
  required?: boolean;
};

export type Column = {
  key: string;
  label: string;
  money?: boolean;
  status?: boolean;
  date?: boolean;
};

type ModulePageProps = {
  title: string;
  kicker?: string;
  endpoint: string;
  columns: Column[];
  fields?: Field[];
  filters?: { name: string; label: string; options: string[] }[];
  createLabel?: string;
  transformSubmit?: (values: Record<string, string | boolean>) => Record<string, unknown>;
  pdfPath?: (row: Record<string, unknown>) => string;
  uploadEntityType?: string;
  allowDelete?: boolean;
};

function getValue(row: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => {
    if (value && typeof value === "object" && key in value) {
      return (value as Record<string, unknown>)[key];
    }
    return undefined;
  }, row);
}

function cellValue(row: Record<string, unknown>, column: Column) {
  const value = getValue(row, column.key);
  if (value === null || value === undefined || value === "") return "-";
  if (column.money) return formatSAR(value);
  if (column.date) return new Date(String(value)).toLocaleDateString("en-SA");
  if (column.status) return <StatusPill value={String(value)} />;
  if (typeof value === "object") return JSON.stringify(value);
  return String(value).replaceAll("_", " ");
}

export function ModulePage({ title, kicker, endpoint, columns, fields = [], filters = [], createLabel = "New record", transformSubmit, pdfPath, uploadEntityType, allowDelete = false }: ModulePageProps) {
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    for (const [key, value] of Object.entries(filterValues)) {
      if (value) params.set(key, value);
    }
    return params.toString();
  }, [filterValues, query]);

  async function load() {
    setLoading(true);
    const suffix = queryString ? `?${queryString}` : "";
    const response = await fetch(`${endpoint}${suffix}`);
    if (response.status === 401) {
      setMessage("Sign in to load company records.");
      setItems([]);
      setLoading(false);
      return;
    }
    const data = await response.json();
    setItems(data.items ?? []);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      load().catch(() => {
        setItems([]);
        setLoading(false);
      });
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryString, endpoint]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    const raw: Record<string, string | boolean> = {};
    for (const field of fields) {
      raw[field.name] = field.type === "checkbox" ? form.get(field.name) === "on" : String(form.get(field.name) ?? "");
    }

    try {
      const body = transformSubmit ? transformSubmit(raw) : raw;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(data.error ?? "Save failed");
        return;
      }
      setMessage("Saved");
      setOpen(false);
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteRow(row: Record<string, unknown>) {
    if (!row.id) return;
    const ok = window.confirm("Delete this record?");
    if (!ok) return;

    const response = await fetch(`${endpoint}/${row.id}`, { method: "DELETE" });
    const data = await response.json().catch(() => ({}));
    setMessage(response.ok ? "Deleted" : (data.error ?? "Delete failed"));
    if (response.ok) {
      await load();
    }
  }

  return (
    <AppShell>
      <PageHeader
        title={title}
        kicker={kicker}
        actions={
          <>
            <button type="button" onClick={load} className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm hover:bg-zinc-50" title="Refresh">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </button>
            {fields.length ? (
              <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white" title={createLabel}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {createLabel}
              </button>
            ) : null}
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-2 rounded-md border border-zinc-200 bg-white p-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-10 w-full rounded-md border border-zinc-200 pl-9 pr-3 text-sm outline-none focus:border-emerald-600"
            placeholder="Search"
          />
        </label>
        {filters.map((filter) => (
          <select
            key={filter.name}
            value={filterValues[filter.name] ?? ""}
            onChange={(event) => setFilterValues((current) => ({ ...current, [filter.name]: event.target.value }))}
            className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-emerald-600"
          >
            <option value="">{filter.label}</option>
            {filter.options.map((option) => (
              <option key={option} value={option}>
                {titleize(option)}
              </option>
            ))}
          </select>
        ))}
      </div>

      {message ? <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">{message}</div> : null}

      <div className="grid gap-3 md:hidden">
        {!loading && items.length === 0 ? <EmptyState /> : null}
        {loading ? <div className="rounded-md border border-zinc-200 bg-white p-4 text-sm text-zinc-500">Loading...</div> : null}
        {items.map((row) => (
          <article key={String(row.id)} className="rounded-md border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="grid gap-3">
              {columns.map((column) => (
                <div key={column.key} className="grid gap-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">{column.label}</p>
                  <div className="text-sm text-zinc-700">{cellValue(row, column)}</div>
                </div>
              ))}
              {pdfPath || uploadEntityType || allowDelete ? (
                <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-3">
                  {pdfPath ? (
                    <a href={pdfPath(row)} className="inline-flex h-9 items-center gap-2 rounded-md border border-zinc-200 px-3 text-sm hover:bg-zinc-50" title="Download PDF">
                      <Download className="h-4 w-4" aria-hidden="true" />
                      PDF
                    </a>
                  ) : null}
                  {uploadEntityType ? (
                    <AttachmentManager
                      entityType={uploadEntityType}
                      entityId={String(row.id)}
                      title="Receipts"
                      onMessage={setMessage}
                    />
                  ) : null}
                  {allowDelete ? (
                    <button type="button" onClick={() => deleteRow(row)} className="inline-flex h-9 items-center gap-2 rounded-md border border-rose-200 px-3 text-sm text-rose-700 hover:bg-rose-50" title="Delete">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Delete
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      <div className="hidden overflow-hidden rounded-md border border-zinc-200 bg-white md:block">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm">
            <thead className="bg-zinc-50">
              <tr>
                {columns.map((column) => (
                  <th key={column.key} className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">
                    {column.label}
                  </th>
                ))}
                {pdfPath || uploadEntityType || allowDelete ? <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Actions</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {items.map((row) => (
                <tr key={String(row.id)} className="hover:bg-zinc-50">
                  {columns.map((column) => (
                    <td key={column.key} className="whitespace-nowrap px-4 py-3 text-zinc-700">
                      {cellValue(row, column)}
                    </td>
                  ))}
                  {pdfPath || uploadEntityType || allowDelete ? (
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {pdfPath ? (
                          <a href={pdfPath(row)} className="grid h-8 w-8 place-items-center rounded-md border border-zinc-200 hover:bg-zinc-50" title="Download PDF">
                            <Download className="h-4 w-4" aria-hidden="true" />
                          </a>
                        ) : null}
                        {uploadEntityType ? (
                          <AttachmentManager
                            entityType={uploadEntityType}
                            entityId={String(row.id)}
                            title="Receipts"
                            onMessage={setMessage}
                          />
                        ) : null}
                        {allowDelete ? (
                          <button type="button" onClick={() => deleteRow(row)} className="grid h-8 w-8 place-items-center rounded-md border border-rose-200 text-rose-700 hover:bg-rose-50" title="Delete">
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && items.length === 0 ? <div className="p-4"><EmptyState /></div> : null}
        {loading ? <div className="p-4 text-sm text-zinc-500">Loading...</div> : null}
      </div>

      {open ? (
        <div className="fixed inset-0 z-40 bg-zinc-950/20 p-3 sm:p-4">
          <div className="ml-auto h-full w-full max-w-xl overflow-y-auto rounded-md bg-white p-4 shadow-xl sm:p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{createLabel}</h2>
              <button type="button" onClick={() => setOpen(false)} disabled={submitting} className="rounded-md border border-zinc-200 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60">
                Close
              </button>
            </div>
            <form onSubmit={submit} className="grid gap-3">
              {fields.map((field) => (
                <label key={field.name} className="grid gap-1 text-sm">
                  <span className="font-medium text-zinc-700">{field.label}</span>
                  {field.type === "select" ? (
                    <select name={field.name} required={field.required} disabled={submitting} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100">
                      <option value="">Select</option>
                      {field.options?.map((option) => (
                        <option key={option} value={option}>
                          {titleize(option)}
                        </option>
                      ))}
                    </select>
                  ) : field.type === "textarea" ? (
                    <textarea name={field.name} disabled={submitting} className="min-h-24 rounded-md border border-zinc-200 px-3 py-2 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
                  ) : field.type === "checkbox" ? (
                    <input name={field.name} type="checkbox" disabled={submitting} className="h-5 w-5 accent-emerald-700 disabled:cursor-not-allowed" />
                  ) : (
                    <input name={field.name} type={field.type ?? "text"} required={field.required} disabled={submitting} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
                  )}
                </label>
              ))}
              <button type="submit" disabled={submitting} className="mt-2 rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-emerald-400">
                {submitting ? "Saving..." : "Save"}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
