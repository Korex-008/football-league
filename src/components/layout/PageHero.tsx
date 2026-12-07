import React from "react";

/**
 * Shared title band for every public inner page: floodlit pitch backdrop,
 * a gold season pill, a big condensed headline and a short intro line.
 */
export function PageHero({
  eyebrow,
  title,
  sub,
}: {
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  sub?: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden bg-slate-950 text-white">
      <div className="pitch-stripes pointer-events-none absolute inset-0" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(55% 120% at 8% -30%, rgba(255,236,190,0.18) 0%, rgba(8,18,29,0) 60%), linear-gradient(180deg, rgba(15,89,56,0.45) 0%, rgba(8,18,29,0.95) 100%)",
        }}
      />
      <svg
        className="pointer-events-none absolute -right-10 top-1/2 hidden h-[260%] -translate-y-1/2 text-white/[0.06] md:block"
        viewBox="0 0 400 400"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        aria-hidden="true"
      >
        <circle cx="200" cy="200" r="120" />
        <circle cx="200" cy="200" r="5" fill="currentColor" />
        <line x1="0" y1="200" x2="400" y2="200" />
      </svg>
      <div className="relative mx-auto max-w-7xl px-4 pb-9 pt-10 sm:px-6 sm:pb-12 sm:pt-14">
        <span className="inline-flex items-center rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs font-semibold text-amber-200">
          {eyebrow}
        </span>
        <h1 className="mt-4 font-display text-5xl font-extrabold uppercase leading-[0.9] sm:text-7xl">
          {title}
        </h1>
        {sub && <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">{sub}</p>}
        <div className="mt-8 h-px w-full bg-gradient-to-r from-amber-300/60 via-white/10 to-transparent" />
      </div>
    </div>
  );
}
