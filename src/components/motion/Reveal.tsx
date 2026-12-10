"use client";

import React, { useEffect, useRef } from "react";
import { usePwa } from "@/components/pwa/PwaProvider";

/**
 * Fades and lifts its content into view as it scrolls on screen.
 * Content that is already on screen at load is left alone, and nothing is
 * hidden at all in Low-Data mode, with reduced motion, or if JavaScript fails.
 */
export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { lowData } = usePwa();

  useEffect(() => {
    const el = ref.current;
    if (!el || lowData) return;
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) return; // already visible, leave it

    el.style.setProperty("--reveal-delay", `${delay}ms`);
    el.classList.add("reveal");

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.setAttribute("data-in", "true");
            io.disconnect();
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [delay, lowData]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
