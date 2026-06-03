"use client";

import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Eye, Upload } from "lucide-react";
import { StatusPill } from "@/components/ui";
import { titleize } from "@/lib/format";

type AttachmentItem = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
  reviewStatus: "PENDING" | "VERIFIED" | "REJECTED";
  reviewNotes?: string | null;
  reviewedAt?: string | null;
  uploadedBy?: { id: string; name: string; email: string } | null;
  reviewedBy?: { id: string; name: string; email: string } | null;
};

type AttachmentManagerProps = {
  entityType: string;
  entityId: string;
  title?: string;
  onMessage?: (message: string) => void;
};

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function AttachmentManager({ entityType, entityId, title = "Attachments", onMessage }: AttachmentManagerProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AttachmentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [canReview, setCanReview] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviewStatus, setReviewStatus] = useState<AttachmentItem["reviewStatus"]>("PENDING");
  const [reviewNotes, setReviewNotes] = useState("");

  const selected = useMemo(
    () => items.find((item) => item.id === selectedId) ?? items[0] ?? null,
    [items, selectedId],
  );

  async function load() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ entityType, entityId });
      const response = await fetch(`/api/attachments?${params.toString()}`);
      const data = await response.json().catch(() => ({}));
      setItems(data.items ?? []);
      setCanReview(Boolean(data.canReview));
      const nextSelectedId = (data.items?.[0]?.id as string | undefined) ?? null;
      setSelectedId((current) => current ?? nextSelectedId);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    load().catch(() => {
      setItems([]);
      setLoading(false);
    });
  }, [open, entityId, entityType]);

  useEffect(() => {
    if (!selected) return;
    setReviewStatus(selected.reviewStatus);
    setReviewNotes(selected.reviewNotes ?? "");
    setSelectedId(selected.id);
  }, [selected?.id]);

  async function upload(file: File | null) {
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("entityType", entityType);
      form.set("entityId", entityId);
      const response = await fetch("/api/attachments", { method: "POST", body: form });
      onMessage?.(response.ok ? "Receipt uploaded" : "Receipt upload failed");
      await load();
    } finally {
      setUploading(false);
    }
  }

  async function saveReview() {
    if (!selected || !canReview || savingReview) return;
    setSavingReview(true);
    try {
      const response = await fetch(`/api/attachments/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewStatus, reviewNotes }),
      });
      const data = await response.json().catch(() => ({}));
      onMessage?.(response.ok ? "Receipt review saved" : (data.error ?? "Could not save receipt review"));
      await load();
    } finally {
      setSavingReview(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid h-8 w-8 place-items-center rounded-md border border-zinc-200 hover:bg-zinc-50"
        title={title}
      >
        <Eye className="h-4 w-4" aria-hidden="true" />
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 bg-zinc-950/30 p-4">
          <div className="mx-auto flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-md bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold">{title}</h2>
                <p className="text-sm text-zinc-500">View, upload, and validate submitted receipts.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-md border border-zinc-200 px-3 py-2 text-sm">
                Close
              </button>
            </div>

            <div className="grid flex-1 gap-0 overflow-hidden lg:grid-cols-[360px_1fr]">
              <div className="overflow-y-auto border-r border-zinc-200 p-4">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm hover:bg-zinc-50">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    {uploading ? "Uploading..." : "Upload receipt"}
                    <input type="file" className="hidden" disabled={uploading} onChange={(event) => upload(event.target.files?.[0] ?? null)} />
                  </label>
                  <button type="button" onClick={() => load()} className="rounded-md border border-zinc-200 px-3 py-2 text-sm hover:bg-zinc-50">
                    Refresh
                  </button>
                </div>

                {loading ? <p className="text-sm text-zinc-500">Loading receipts...</p> : null}

                {!loading && items.length === 0 ? (
                  <div className="rounded-md border border-dashed border-zinc-200 p-4 text-sm text-zinc-500">
                    No receipts uploaded yet.
                  </div>
                ) : null}

                <div className="space-y-3">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full rounded-md border p-3 text-left ${selected?.id === item.id ? "border-emerald-600 bg-emerald-50" : "border-zinc-200 hover:bg-zinc-50"}`}
                    >
                      <div className="mb-2 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-zinc-900">{item.originalName}</p>
                          <p className="text-xs text-zinc-500">{formatFileSize(item.size)} • {new Date(item.createdAt).toLocaleString("en-SA")}</p>
                        </div>
                        <StatusPill value={item.reviewStatus} />
                      </div>
                      <p className="text-xs text-zinc-500">
                        Uploaded by {item.uploadedBy?.name ?? "Unknown"}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex min-h-0 flex-col overflow-hidden">
                {selected ? (
                  <>
                    <div className="border-b border-zinc-200 px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-zinc-900">{selected.originalName}</h3>
                          <p className="text-sm text-zinc-500">
                            Uploaded by {selected.uploadedBy?.name ?? "Unknown"} on {new Date(selected.createdAt).toLocaleString("en-SA")}
                          </p>
                        </div>
                        <a href={`/api/attachments/${selected.id}/file`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm hover:bg-zinc-50">
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          Open file
                        </a>
                      </div>
                    </div>

                    <div className="grid min-h-0 flex-1 gap-0 xl:grid-cols-[1fr_340px]">
                      <div className="min-h-0 overflow-auto bg-zinc-50 p-4">
                        {selected.mimeType.startsWith("image/") ? (
                          <img src={`/api/attachments/${selected.id}/file`} alt={selected.originalName} className="mx-auto max-h-[70vh] rounded-md border border-zinc-200 bg-white shadow-sm" />
                        ) : selected.mimeType === "application/pdf" ? (
                          <iframe src={`/api/attachments/${selected.id}/file`} title={selected.originalName} className="h-[70vh] w-full rounded-md border border-zinc-200 bg-white" />
                        ) : (
                          <div className="rounded-md border border-zinc-200 bg-white p-5 text-sm text-zinc-600">
                            Inline preview is available for images and PDFs. Use “Open file” for this format.
                          </div>
                        )}
                      </div>

                      <div className="overflow-y-auto border-l border-zinc-200 p-4">
                        <div className="mb-4">
                          <h4 className="font-semibold text-zinc-900">Receipt Review</h4>
                          <p className="text-sm text-zinc-500">Mark whether this receipt has been checked.</p>
                        </div>

                        <div className="grid gap-3">
                          <div className="rounded-md border border-zinc-200 p-3 text-sm">
                            <p className="font-medium text-zinc-900">Current status</p>
                            <div className="mt-2">
                              <StatusPill value={selected.reviewStatus} />
                            </div>
                            {selected.reviewedBy ? (
                              <p className="mt-2 text-xs text-zinc-500">
                                Reviewed by {selected.reviewedBy.name} {selected.reviewedAt ? `on ${new Date(selected.reviewedAt).toLocaleString("en-SA")}` : ""}
                              </p>
                            ) : (
                              <p className="mt-2 text-xs text-zinc-500">Not reviewed yet.</p>
                            )}
                          </div>

                          <label className="grid gap-1 text-sm">
                            <span className="font-medium text-zinc-700">Validation status</span>
                            <select
                              value={reviewStatus}
                              disabled={!canReview || savingReview}
                              onChange={(event) => setReviewStatus(event.target.value as AttachmentItem["reviewStatus"])}
                              className="h-10 rounded-md border border-zinc-200 bg-white px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100"
                            >
                              <option value="PENDING">Pending</option>
                              <option value="VERIFIED">Verified</option>
                              <option value="REJECTED">Rejected</option>
                            </select>
                          </label>

                          <label className="grid gap-1 text-sm">
                            <span className="font-medium text-zinc-700">Reviewer notes</span>
                            <textarea
                              value={reviewNotes}
                              disabled={!canReview || savingReview}
                              onChange={(event) => setReviewNotes(event.target.value)}
                              className="min-h-28 rounded-md border border-zinc-200 px-3 py-2 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100"
                              placeholder="Add what was checked, any mismatch, or approval notes"
                            />
                          </label>

                          <button
                            type="button"
                            disabled={!canReview || savingReview}
                            onClick={saveReview}
                            className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-emerald-400"
                          >
                            {savingReview ? "Saving..." : "Save review"}
                          </button>

                          {!canReview ? (
                            <p className="text-xs text-zinc-500">You can view receipts here. Review/validation is available to finance reviewers and admins.</p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="grid flex-1 place-items-center p-6 text-sm text-zinc-500">
                    Select a receipt to preview it.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
