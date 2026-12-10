"use client";

import React, { useEffect, useState } from "react";

function parts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    d: Math.floor(total / 86400),
    h: Math.floor((total % 86400) / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  };
}

/** Live countdown to a kick-off time. Renders nothing until mounted, so it never mismatches the server. */
export function Countdown({ target }: { target: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (now === null) return <span className="inline-block h-6" aria-hidden="true" />;

  const diff = new Date(target).getTime() - now;
  if (diff <= 0) {
    return <span className="font-semibold text-amber-200">Kick-off is about to happen</span>;
  }
  const p = parts(diff);
  const cells: Array<[number, string]> = [
    [p.d, "d"],
    [p.h, "h"],
    [p.m, "m"],
    [p.s, "s"],
  ];
  return (
    <span className="inline-flex items-center gap-2" aria-label="Time until kick-off">
      {cells.map(([n, unit]) => (
        <span key={unit} className="inline-flex items-baseline gap-0.5">
          <span className="score-numeral text-2xl text-white tabular-nums">{String(n).padStart(2, "0")}</span>
          <span className="text-xs font-medium text-amber-200/80">{unit}</span>
        </span>
      ))}
    </span>
  );
}
