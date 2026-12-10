import React from "react";

export interface StrengthRow {
  label: string;
  value: number; // 0..99
}

/** Horizontal rating bars that grow in. Pure markup, usable in server components. */
export function StrengthBars({
  rows,
  color = "#fcd34d",
  rated = true,
}: {
  rows: StrengthRow[];
  color?: string;
  rated?: boolean;
}) {
  return (
    <div className="space-y-3">
      {rows.map((r, i) => (
        <div key={r.label}>
          <div className="mb-1 flex items-baseline justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{r.label}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
            <div
              className="bar-grow h-full rounded-full"
              style={{
                width: `${rated ? r.value : 0}%`,
                background: `linear-gradient(90deg, ${color}99, ${color})`,
                animationDelay: `${i * 120}ms`,
              }}
            />
          </div>
        </div>
      ))}
      {!rated && (
        <p className="text-xs text-slate-500 dark:text-slate-400">Bars appear after the first completed match.</p>
      )}
    </div>
  );
}
