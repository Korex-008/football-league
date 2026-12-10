"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { usePwa } from "@/components/pwa/PwaProvider";
import { darken, readableInk, safeHex, withAlpha } from "@/lib/color-utils";

export interface CineNode {
  slotIndex: number;
  pitchX: number; // 0..100 left to right
  pitchY: number; // 0 = attacking end (far), 100 = own goal (near)
  fullName?: string | null;
  jerseyNumber?: number | null;
  positionLabel?: string;
  isCaptain?: boolean;
  publicId?: string;
  photoUrl?: string | null;
  rating?: number;
  goals?: number;
  assists?: number;
  appearances?: number;
  motmAwards?: number;
}

const W = 100;
const H = 130;
const TOP = 15;
const BOTTOM = 126;

/** Perspective projection: pitch space (u across, v far-to-near) to screen units. t = camera tilt 0..1. */
function project(u: number, v: number, t: number) {
  const far = 1 - 0.58 * t;
  const sv = far + (1 - far) * v;
  const x = 50 + (u - 0.5) * 94 * sv;
  const y = TOP + (BOTTOM - TOP) * Math.pow(v, 1 + 0.55 * t);
  return { x, y, s: sv };
}

function poly(points: Array<[number, number]>, t: number, close = true) {
  const d = points
    .map(([u, v], i) => {
      const p = project(u, v, t);
      return `${i === 0 ? "M" : "L"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
    })
    .join(" ");
  return close ? `${d} Z` : d;
}

function ellipsePoints(cu: number, cv: number, ru: number, rv: number, n = 48): Array<[number, number]> {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cu + Math.cos(a) * ru, cv + Math.sin(a) * rv] as [number, number];
  });
}

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export function CinematicPitch({
  nodes,
  teamName,
  formation,
  primaryColor,
}: {
  nodes: CineNode[];
  teamName: string;
  formation: string;
  primaryColor: string;
}) {
  const { lowData } = usePwa();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState(0);
  const [started, setStarted] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [instant, setInstant] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);

  const ordered = useMemo(() => [...nodes].sort((a, b) => b.pitchY - a.pitchY || a.pitchX - b.pitchX), [nodes]);
  const orderOf = useMemo(() => new Map(ordered.map((n, i) => [n.slotIndex, i])), [ordered]);

  const run = useCallback(() => {
    setSelected(null);
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || lowData) {
      setInstant(true);
      setTilt(1);
      setStarted(true);
      return;
    }
    setInstant(false);
    setTilt(0);
    setStarted(true);
    setRunKey((k) => k + 1);
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 1300);
      setTilt(ease(p));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [lowData]);

  // Start the "camera move" the first time the pitch scrolls into view
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      run();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          run();
        }
      },
      { threshold: 0.3 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [run]);

  const t = tilt;
  const lineStroke = "rgba(255,255,255,0.55)";
  const baseDelay = 1150;
  const gap = 150;
  const sel = selected !== null ? nodes.find((n) => n.slotIndex === selected) : undefined;
  const base = safeHex(primaryColor);
  const st = { from: base, to: darken(base, 0.55), ink: readableInk(base), glow: withAlpha(base, 0.55) };

  const stripes = Array.from({ length: 8 }, (_, i) => i).filter((i) => i % 2 === 1);

  return (
    <div ref={wrapRef} className="mx-auto w-full max-w-xl">
      <div
        className="relative w-full select-none overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl"
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        {/* Stadium: dark stands with a crowd of tiny lights, and floodlight glow */}
        <div
          className="absolute inset-x-0 top-0 h-[20%]"
          style={{
            background:
              "radial-gradient(circle at 20% 60%, rgba(255,236,190,0.55) 0 1px, transparent 2px) 0 0/11px 9px, radial-gradient(circle at 70% 40%, rgba(255,255,255,0.4) 0 1px, transparent 2px) 5px 4px/13px 10px, linear-gradient(180deg, #060b14 0%, #0f1c2c 100%)",
            opacity: 0.9,
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(40% 30% at 8% 4%, rgba(255,236,190,0.30) 0%, transparent 70%), radial-gradient(40% 30% at 92% 4%, rgba(255,236,190,0.30) 0%, transparent 70%)",
          }}
          aria-hidden="true"
        />

        {/* The pitch, drawn in perspective */}
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="cine-grass" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0b4a2e" />
              <stop offset="100%" stopColor="#1b9a5d" />
            </linearGradient>
          </defs>
          <path
            d={poly([[0, 0], [1, 0], [1, 1], [0, 1]], t)}
            fill="url(#cine-grass)"
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="0.4"
          />
          {stripes.map((i) => (
            <path
              key={i}
              d={poly([[0, i / 8], [1, i / 8], [1, (i + 1) / 8], [0, (i + 1) / 8]], t)}
              fill="rgba(255,255,255,0.055)"
            />
          ))}
          <g fill="none" stroke={lineStroke} strokeWidth="0.45" strokeLinejoin="round">
            <path d={poly([[0, 0], [1, 0], [1, 1], [0, 1]], t)} />
            <path d={poly([[0, 0.5], [1, 0.5]], t, false)} />
            <path d={poly(ellipsePoints(0.5, 0.5, 0.134, 0.087), t)} />
            <path d={poly([[0.204, 0], [0.204, 0.157], [0.796, 0.157], [0.796, 0]], t, false)} />
            <path d={poly([[0.365, 0], [0.365, 0.052], [0.635, 0.052], [0.635, 0]], t, false)} />
            <path d={poly([[0.204, 1], [0.204, 0.843], [0.796, 0.843], [0.796, 1]], t, false)} />
            <path d={poly([[0.365, 1], [0.365, 0.948], [0.635, 0.948], [0.635, 1]], t, false)} />
          </g>
          <circle cx={project(0.5, 0.5, t).x} cy={project(0.5, 0.5, t).y} r="0.7" fill={lineStroke} />
        </svg>

        {/* Depth: darken the far end, vignette the edges */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(6,11,20,0.55) 0%, transparent 38%, transparent 80%, rgba(6,11,20,0.45) 100%), radial-gradient(ellipse at center, transparent 55%, rgba(6,11,20,0.55) 100%)",
          }}
          aria-hidden="true"
        />

        {/* Team header and overall rating */}
        <div className="absolute left-3 top-2.5 z-30 flex items-center gap-2">
          <span className="h-3 w-3 rounded-full ring-2 ring-white/70" style={{ backgroundColor: primaryColor }} />
          <div className="leading-none">
            <p className="max-w-[9rem] truncate font-display text-lg font-extrabold uppercase text-white">{teamName}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-amber-200">{formation}</p>
          </div>
        </div>
        {/* Players */}
        {started &&
          ordered.map((n) => {
            const p = project(n.pitchX / 100, n.pitchY / 100, t);
            const cs = 0.66 + 0.4 * p.s;
            const idx = orderOf.get(n.slotIndex) ?? 0;
            const delay = instant ? 0 : baseDelay + idx * gap;
            const surname = (n.fullName ?? "Player").trim().split(/\s+/).slice(-1)[0].slice(0, 9);
            const isSel = selected === n.slotIndex;
            return (
              <button
                key={`${runKey}-${n.slotIndex}`}
                type="button"
                onClick={() => setSelected((c) => (c === n.slotIndex ? null : n.slotIndex))}
                aria-label={`${n.fullName ?? "Player"}, ${n.positionLabel ?? ""}`}
                className="absolute z-20 focus:outline-none"
                style={{
                  left: `${p.x}%`,
                  top: `${(p.y / H) * 100}%`,
                  transform: `translate(-50%, -88%) scale(${cs.toFixed(3)})`,
                  zIndex: 20 + Math.round(p.y),
                }}
              >
                <div
                  className={instant ? "" : "cine-drop"}
                  style={{ animationDelay: `${delay}ms`, width: 56 }}
                >
                  {/* ground shadow */}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 left-1/2 h-2.5 w-11 -translate-x-1/2 rounded-full bg-black/45 blur-[3px]"
                  />
                  {/* landing flash */}
                  {!instant && (
                    <span
                      aria-hidden="true"
                      className="cine-land absolute -bottom-2 left-1/2 h-8 w-14 -translate-x-1/2 rounded-full"
                      style={{ animationDelay: `${delay + 380}ms`, background: st.glow }}
                    />
                  )}
                  <div
                    className="relative overflow-hidden rounded-lg border text-center shadow-xl"
                    style={{
                      borderColor: isSel ? "#fcd34d" : st.from,
                      background: `linear-gradient(160deg, ${st.from} 0%, ${st.to} 100%)`,
                      boxShadow: isSel ? `0 0 0 2px #fcd34d, 0 8px 22px ${st.glow}` : `0 6px 16px ${st.glow}`,
                      color: st.ink,
                    }}
                  >
                    <div className="px-1.5 pt-1 text-left">
                      <span className="font-display text-[17px] font-extrabold uppercase leading-none">{n.positionLabel}</span>
                    </div>
                    <div className="mx-auto mt-0.5 flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-black/20">
                      {n.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={n.photoUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="font-display text-lg font-extrabold leading-none">{n.jerseyNumber ?? "•"}</span>
                      )}
                    </div>
                    <div className="mt-0.5 bg-black/55 px-1 py-[3px]">
                      <p className="truncate text-[9px] font-bold uppercase leading-none text-white">
                        {surname}
                        {n.isCaptain ? " ©" : ""}
                      </p>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}

        {/* Replay the camera move */}
        <button
          type="button"
          onClick={run}
          className="absolute bottom-2.5 left-3 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/70 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur hover:bg-white/10"
        >
          <RotateCcw className="h-3 w-3" /> Replay
        </button>

        {/* Tapped player: profile sheet */}
        {sel && (
          <div className="animate-unfold absolute inset-x-2 bottom-2 z-40 flex items-center gap-3 rounded-xl border border-white/15 bg-slate-950/95 p-3 text-white shadow-2xl backdrop-blur-md">
            <div
              className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl"
              style={{
                background: `linear-gradient(160deg, ${st.from}, ${st.to})`,
                color: st.ink,
              }}
            >
              <span className="font-display text-xl font-extrabold uppercase leading-none">{sel.positionLabel}</span>
              <span className="mt-0.5 text-[10px] font-bold leading-none">#{sel.jerseyNumber ?? "-"}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-xl font-bold uppercase leading-tight">{sel.fullName}</p>
              <p className="text-xs text-slate-300">
                #{sel.jerseyNumber ?? "-"} · {sel.positionLabel}
                {sel.isCaptain ? " · Captain" : ""}
              </p>
              <p className="mt-0.5 text-[11px] text-amber-200">
                {sel.appearances ?? 0} apps · {sel.goals ?? 0} goals · {sel.assists ?? 0} assists
                {(sel.motmAwards ?? 0) > 0 ? ` · ${sel.motmAwards} MOTM` : ""}
              </p>
            </div>
            {sel.publicId && (
              <Link
                href={`/players/${sel.publicId}`}
                className="shrink-0 rounded-lg bg-amber-300 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200"
              >
                Profile
              </Link>
            )}
            <button
              type="button"
              aria-label="Close player card"
              onClick={() => setSelected(null)}
              className="shrink-0 rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}
      </div>
      <p className="mt-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
        Tap a player for details.
      </p>
    </div>
  );
}
