import { formatSAR } from "@/lib/format";

export function PageHeader({ title, kicker, actions }: { title: string; kicker?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {kicker ? <p className="mb-1 text-xs font-medium uppercase tracking-[0.12em] text-emerald-700">{kicker}</p> : null}
        <h1 className="text-2xl font-semibold tracking-normal text-zinc-950">{title}</h1>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function MetricCard({ label, value, tone = "zinc" }: { label: string; value: unknown; tone?: "zinc" | "green" | "blue" | "amber" | "rose" }) {
  const tones = {
    zinc: "border-zinc-200 bg-white",
    green: "border-emerald-200 bg-emerald-50",
    blue: "border-blue-200 bg-blue-50",
    amber: "border-amber-200 bg-amber-50",
    rose: "border-rose-200 bg-rose-50",
  };

  return (
    <div className={`rounded-md border p-4 ${tones[tone]}`}>
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-zinc-950">{typeof value === "number" || typeof value === "string" ? formatSAR(value) : String(value)}</p>
    </div>
  );
}

export function StatusPill({ value }: { value: string }) {
  const normalized = value.toLowerCase();
  const tone = normalized.includes("approved") || normalized.includes("paid") || normalized.includes("ready") || normalized.includes("profit")
    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : normalized.includes("rejected") || normalized.includes("loss") || normalized.includes("overdue")
      ? "border-rose-200 bg-rose-50 text-rose-800"
      : normalized.includes("pending") || normalized.includes("partial")
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-zinc-200 bg-zinc-50 text-zinc-700";

  return <span className={`inline-flex rounded-md border px-2 py-1 text-xs font-medium ${tone}`}>{value.replaceAll("_", " ")}</span>;
}

export function EmptyState({ label = "No records found" }: { label?: string }) {
  return <div className="rounded-md border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">{label}</div>;
}
