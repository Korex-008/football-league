import React from "react";
import { cn } from "@/lib/utils";
import { MATCH_STATUS_LABELS } from "@/lib/constants";

export function MatchStatusBadge({
  status,
  minute,
  compact = false,
}: {
  status: string;
  minute?: number | null;
  compact?: boolean;
}) {
  if (status === "live") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full bg-rose-600 font-mono font-bold uppercase tracking-wider text-white shadow-xs",
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-white animate-live-dot" />
        LIVE{minute != null ? ` ${minute}'` : ""}
      </span>
    );
  }

  if (status === "half_time") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full bg-amber-500/15 font-mono font-bold uppercase tracking-wider text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300",
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        )}
      >
        HT
      </span>
    );
  }

  if (status === "full_time") {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-full bg-slate-900 font-mono font-semibold uppercase tracking-wider text-white dark:bg-slate-700",
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        )}
      >
        FT
      </span>
    );
  }

  if (status === "postponed") {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-full bg-amber-100 font-semibold uppercase tracking-wider text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        )}
      >
        Postponed
      </span>
    );
  }

  if (status === "cancelled") {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-full bg-rose-100 font-semibold uppercase tracking-wider text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        )}
      >
        Cancelled
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-emerald-50 font-semibold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800",
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
      )}
    >
      {MATCH_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function WorkflowBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    approved: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800",
    published: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800",
    active: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800",
    submitted: "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:ring-blue-800",
    pending: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800",
    pending_review: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800",
    draft: "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
    locked: "bg-slate-900 text-white ring-slate-700 dark:bg-slate-700",
    rejected: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800",
    suspended: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800",
    archived: "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:ring-slate-700",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ring-1",
        styles[status] ?? styles.draft
      )}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function SamplePill({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
        className
      )}
      title="Clearly labelled sample placeholder data"
    >
      Sample
    </span>
  );
}

export function FormPills({ form }: { form: string }) {
  const items = form
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => s === "W" || s === "D" || s === "L")
    .slice(-5);

  if (items.length === 0) {
    return <span className="text-xs text-slate-400">—</span>;
  }

  return (
    <div className="inline-flex items-center gap-1" aria-label={`Recent form: ${items.join(", ")}`}>
      {items.map((res, idx) => (
        <span
          key={`${res}-${idx}`}
          className={cn(
            "inline-flex h-5 w-5 items-center justify-center rounded-md font-mono text-[10px] font-bold",
            res === "W" && "bg-emerald-600 text-white",
            res === "D" && "bg-slate-300 text-slate-800 dark:bg-slate-600 dark:text-white",
            res === "L" && "bg-rose-600 text-white"
          )}
          title={res === "W" ? "Win" : res === "D" ? "Draw" : "Loss"}
        >
          {res}
        </span>
      ))}
    </div>
  );
}
