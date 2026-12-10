"use client";

import React, { useRef } from "react";
import { usePwa } from "@/components/pwa/PwaProvider";

/**
 * Gives a card a soft 3D tilt and light sheen that follow a mouse pointer.
 * On touch screens it does nothing (cards still press down via CSS).
 */
export function Tilt({
  children,
  className = "",
  max = 7,
}: {
  children: React.ReactNode;
  className?: string;
  max?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { lowData } = usePwa();

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lowData || e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(800px) rotateX(${((0.5 - py) * max).toFixed(2)}deg) rotateY(${((px - 0.5) * max).toFixed(2)}deg) translateZ(0) scale(1.02)`;
    el.style.setProperty("--sheen-x", `${(px * 100).toFixed(0)}%`);
    el.style.setProperty("--sheen-y", `${(py * 100).toFixed(0)}%`);
    el.style.setProperty("--sheen-o", "1");
  };

  const reset = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = "";
    el.style.setProperty("--sheen-o", "0");
  };

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={reset}
      className={`tilt-card relative will-change-transform ${className}`}
    >
      {children}
      <span aria-hidden="true" className="tilt-sheen pointer-events-none absolute inset-0 rounded-2xl" />
    </div>
  );
}
