"use client";

import { AppShell } from "@/components/AppShell";
import { AttachmentManager } from "@/components/AttachmentManager";
import { EmptyState, PageHeader, StatusPill } from "@/components/ui";
import { formatSAR } from "@/lib/format";
import { Download, Plus, Trash2 } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

type Invoice = {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  customerVatNumber?: string | null;
  totalExcludingVat: string;
  vatAmount: string;
  totalIncludingVat: string;
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID" | "OVERDUE";
};

type InvoiceItemInput = {
  description: string;
  quantity: string;
  unitPrice: string;
};

const paymentStatuses = ["UNPAID", "PARTIAL", "PAID", "OVERDUE"] as const;

function emptyItem(): InvoiceItemInput {
  return { description: "", quantity: "1", unitPrice: "" };
}

export default function InvoicesPage() {
  const [items, setItems] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [form, setForm] = useState({
    invoiceNumber: "",
    invoiceDate: "",
    dueDate: "",
    customerName: "",
    customerVatNumber: "",
    paymentStatus: "UNPAID",
    notes: "",
  });
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItemInput[]>([emptyItem()]);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (paymentStatus) params.set("status", paymentStatus);
    return params.toString();
  }, [paymentStatus, query]);

  const totals = useMemo(() => {
    return invoiceItems.reduce(
      (sum, item) => {
        const quantity = Number(item.quantity || 0);
        const unitPrice = Number(item.unitPrice || 0);
        const lineExVat = quantity * unitPrice;
        const lineVat = lineExVat * 0.15;

        return {
          exVat: sum.exVat + lineExVat,
          vat: sum.vat + lineVat,
          total: sum.total + lineExVat + lineVat,
        };
      },
      { exVat: 0, vat: 0, total: 0 },
    );
  }, [invoiceItems]);

  async function load() {
    setLoading(true);
    const suffix = queryString ? `?${queryString}` : "";
    const response = await fetch(`/api/invoices${suffix}`);
    const data = await response.json().catch(() => ({}));
    setItems(data.items ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load().catch(() => {
      setItems([]);
      setLoading(false);
    });
  }, [queryString]);

  function updateItem(index: number, patch: Partial<InvoiceItemInput>) {
    setInvoiceItems((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  }

  function addItemRow() {
    setInvoiceItems((current) => [...current, emptyItem()]);
  }

  function removeItemRow(index: number) {
    setInvoiceItems((current) => (current.length === 1 ? current : current.filter((_, itemIndex) => itemIndex !== index)));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    try {
      const payload = {
        invoiceNumber: form.invoiceNumber.trim(),
        invoiceDate: form.invoiceDate,
        dueDate: form.dueDate || undefined,
        customerName: form.customerName.trim(),
        customerVatNumber: form.customerVatNumber.trim() || undefined,
        paymentStatus: form.paymentStatus,
        notes: form.notes.trim() || undefined,
        items: invoiceItems.map((item) => ({
          description: item.description.trim(),
          quantity: Number(item.quantity || 0),
          unitPrice: Number(item.unitPrice || 0),
          vatRate: 15,
        })),
      };

      const response = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(data.error ?? "Could not create invoice");
        return;
      }

      setOpen(false);
      setMessage("Invoice created");
      setForm({
        invoiceNumber: "",
        invoiceDate: "",
        dueDate: "",
        customerName: "",
        customerVatNumber: "",
        paymentStatus: "UNPAID",
        notes: "",
      });
      setInvoiceItems([emptyItem()]);
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteInvoice(id: string) {
    const ok = window.confirm("Delete this invoice?");
    if (!ok) return;

    const response = await fetch(`/api/invoices/${id}`, { method: "DELETE" });
    const data = await response.json().catch(() => ({}));
    setMessage(response.ok ? "Invoice deleted" : (data.error ?? "Delete failed"));
    if (response.ok) await load();
  }

  return (
    <AppShell>
      <PageHeader
        title="Invoices"
        kicker="Sales and VAT"
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create invoice
          </button>
        }
      />

      <div className="mb-4 flex flex-col gap-2 rounded-md border border-zinc-200 bg-white p-3 sm:flex-row sm:items-center">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="h-10 flex-1 rounded-md border border-zinc-200 px-3 text-sm outline-none focus:border-emerald-600"
          placeholder="Search invoice number or customer"
        />
        <select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)} className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-emerald-600">
          <option value="">Payment status</option>
          {paymentStatuses.map((status) => (
            <option key={status} value={status}>
              {status.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </div>

      {message ? <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">{message}</div> : null}

      <div className="grid gap-3 md:hidden">
        {!loading && items.length === 0 ? <EmptyState /> : null}
        {loading ? <div className="rounded-md border border-zinc-200 bg-white p-4 text-sm text-zinc-500">Loading...</div> : null}
        {items.map((invoice) => (
          <article key={invoice.id} className="rounded-md border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="grid gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">Invoice</p>
                <p className="text-sm font-medium text-zinc-900">{invoice.invoiceNumber}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">Date</p>
                  <p className="text-sm text-zinc-700">{new Date(invoice.invoiceDate).toLocaleDateString("en-SA")}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">Customer</p>
                  <p className="text-sm text-zinc-700">{invoice.customerName}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">Customer VAT</p>
                  <p className="text-sm text-zinc-700">{invoice.customerVatNumber || "-"}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">Payment</p>
                  <div className="mt-1"><StatusPill value={invoice.paymentStatus} /></div>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">Ex VAT</p>
                  <p className="text-sm text-zinc-700">{formatSAR(invoice.totalExcludingVat)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">VAT</p>
                  <p className="text-sm text-zinc-700">{formatSAR(invoice.vatAmount)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">Total</p>
                  <p className="text-sm font-medium text-zinc-900">{formatSAR(invoice.totalIncludingVat)}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-3">
                <a href={`/api/invoices/${invoice.id}/pdf`} className="inline-flex h-9 items-center gap-2 rounded-md border border-zinc-200 px-3 text-sm hover:bg-zinc-50" title="Download PDF">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  PDF
                </a>
                <AttachmentManager entityType="INVOICE" entityId={invoice.id} title="Invoice attachments" onMessage={setMessage} />
                <button type="button" onClick={() => deleteInvoice(invoice.id)} className="inline-flex h-9 items-center gap-2 rounded-md border border-rose-200 px-3 text-sm text-rose-700 hover:bg-rose-50" title="Delete">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="hidden overflow-hidden rounded-md border border-zinc-200 bg-white md:block">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm">
            <thead className="bg-zinc-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Invoice no.</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Date</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Customer</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Customer VAT</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Ex VAT</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">VAT</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Total</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Payment</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {items.map((invoice) => (
                <tr key={invoice.id} className="hover:bg-zinc-50">
                  <td className="px-4 py-3">{invoice.invoiceNumber}</td>
                  <td className="px-4 py-3">{new Date(invoice.invoiceDate).toLocaleDateString("en-SA")}</td>
                  <td className="px-4 py-3">{invoice.customerName}</td>
                  <td className="px-4 py-3">{invoice.customerVatNumber || "-"}</td>
                  <td className="px-4 py-3">{formatSAR(invoice.totalExcludingVat)}</td>
                  <td className="px-4 py-3">{formatSAR(invoice.vatAmount)}</td>
                  <td className="px-4 py-3">{formatSAR(invoice.totalIncludingVat)}</td>
                  <td className="px-4 py-3"><StatusPill value={invoice.paymentStatus} /></td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <a href={`/api/invoices/${invoice.id}/pdf`} className="grid h-8 w-8 place-items-center rounded-md border border-zinc-200 hover:bg-zinc-50" title="Download PDF">
                        <Download className="h-4 w-4" aria-hidden="true" />
                      </a>
                      <AttachmentManager entityType="INVOICE" entityId={invoice.id} title="Invoice attachments" onMessage={setMessage} />
                      <button type="button" onClick={() => deleteInvoice(invoice.id)} className="grid h-8 w-8 place-items-center rounded-md border border-rose-200 text-rose-700 hover:bg-rose-50" title="Delete">
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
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
          <div className="ml-auto h-full w-full max-w-3xl overflow-y-auto rounded-md bg-white p-4 shadow-xl sm:p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Create Invoice</h2>
                <p className="text-sm text-zinc-500">Add one or more line items. VAT is calculated at 15% per line.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} disabled={submitting} className="rounded-md border border-zinc-200 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60">
                Close
              </button>
            </div>

            <form onSubmit={submit} className="grid gap-5">
              <div className="grid gap-3 md:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  <span className="font-medium text-zinc-700">Invoice number</span>
                  <input value={form.invoiceNumber} disabled={submitting} onChange={(event) => setForm((current) => ({ ...current, invoiceNumber: event.target.value }))} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" required />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="font-medium text-zinc-700">Invoice date</span>
                  <input type="date" value={form.invoiceDate} disabled={submitting} onChange={(event) => setForm((current) => ({ ...current, invoiceDate: event.target.value }))} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" required />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="font-medium text-zinc-700">Due date</span>
                  <input type="date" value={form.dueDate} disabled={submitting} onChange={(event) => setForm((current) => ({ ...current, dueDate: event.target.value }))} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="font-medium text-zinc-700">Payment status</span>
                  <select value={form.paymentStatus} disabled={submitting} onChange={(event) => setForm((current) => ({ ...current, paymentStatus: event.target.value }))} className="h-10 rounded-md border border-zinc-200 bg-white px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100">
                    {paymentStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="font-medium text-zinc-700">Customer name</span>
                  <input value={form.customerName} disabled={submitting} onChange={(event) => setForm((current) => ({ ...current, customerName: event.target.value }))} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" required />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="font-medium text-zinc-700">Customer VAT number</span>
                  <input value={form.customerVatNumber} disabled={submitting} onChange={(event) => setForm((current) => ({ ...current, customerVatNumber: event.target.value }))} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
                </label>
              </div>

              <section className="rounded-md border border-zinc-200">
                <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
                  <h3 className="text-sm font-semibold">Invoice Items</h3>
                  <button type="button" onClick={addItemRow} disabled={submitting} className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60">
                    Add line
                  </button>
                </div>
                <div className="grid gap-3 p-4">
                  {invoiceItems.map((item, index) => (
                    <div key={index} className="grid gap-3 rounded-md border border-zinc-200 p-3 md:grid-cols-[1.8fr_0.6fr_0.8fr_auto]">
                      <label className="grid gap-1 text-sm">
                        <span className="font-medium text-zinc-700">Description</span>
                        <input value={item.description} disabled={submitting} onChange={(event) => updateItem(index, { description: event.target.value })} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" required />
                      </label>
                      <label className="grid gap-1 text-sm">
                        <span className="font-medium text-zinc-700">Qty</span>
                        <input type="number" min="0" step="0.01" value={item.quantity} disabled={submitting} onChange={(event) => updateItem(index, { quantity: event.target.value })} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" required />
                      </label>
                      <label className="grid gap-1 text-sm">
                        <span className="font-medium text-zinc-700">Unit price</span>
                        <input type="number" min="0" step="0.01" value={item.unitPrice} disabled={submitting} onChange={(event) => updateItem(index, { unitPrice: event.target.value })} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" required />
                      </label>
                      <div className="flex items-end">
                        <button type="button" onClick={() => removeItemRow(index)} disabled={submitting} className="grid h-10 w-10 place-items-center rounded-md border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60" title="Remove line">
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <div className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm sm:max-w-sm sm:justify-self-end">
                <div className="flex items-center justify-between gap-6">
                  <span className="text-zinc-600">Total excluding VAT</span>
                  <span className="font-medium">{formatSAR(totals.exVat)}</span>
                </div>
                <div className="flex items-center justify-between gap-6">
                  <span className="text-zinc-600">VAT 15%</span>
                  <span className="font-medium">{formatSAR(totals.vat)}</span>
                </div>
                <div className="flex items-center justify-between gap-6 border-t border-zinc-200 pt-2">
                  <span className="font-medium text-zinc-900">Total including VAT</span>
                  <span className="font-semibold text-zinc-950">{formatSAR(totals.total)}</span>
                </div>
              </div>

              <label className="grid gap-1 text-sm">
                <span className="font-medium text-zinc-700">Notes</span>
                <textarea value={form.notes} disabled={submitting} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} className="min-h-24 rounded-md border border-zinc-200 px-3 py-2 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" />
              </label>

              <button type="submit" disabled={submitting} className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-emerald-400">
                {submitting ? "Saving..." : "Save invoice"}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
