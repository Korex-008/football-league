"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface PitchNode {
  slotIndex: number;
  playerId: number | null;
  positionLabel: string;
  pitchX: number; // 0..100
  pitchY: number; // 0..100
  jerseyNumber?: number;
  fullName?: string;
  isCaptain?: boolean;
  isGoalkeeper?: boolean;
  publicId?: string;
  photoUrl?: string | null;
}

interface FootballPitchProps {
  nodes: PitchNode[];
  teamName: string;
  formation: string;
  primaryColor?: string;
  interactive?: boolean;
  selectedSlotIndex?: number | null;
  onSelectSlot?: (slotIndex: number) => void;
  onMoveSlot?: (slotIndex: number, x: number, y: number) => void;
  compact?: boolean;
  className?: string;
}

function getShortPlayerName(fullName?: string): string {
  if (!fullName) return "Unassigned";
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 11);
  return parts[parts.length - 1].slice(0, 12);
}

export function FootballPitch({
  nodes,
  teamName,
  formation,
  primaryColor = "#059669",
  interactive = false,
  selectedSlotIndex = null,
  onSelectSlot,
  onMoveSlot,
  compact = false,
  className,
}: FootballPitchProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [draggingSlot, setDraggingSlot] = useState<number | null>(null);
  const [cardSlot, setCardSlot] = useState<number | null>(null);
  const cardNode = cardSlot !== null ? nodes.find((n) => n.slotIndex === cardSlot && n.playerId !== null) : undefined;

  const safeColor = /^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#059669";

  const updatePointerPos = (clientX: number, clientY: number, slotIndex: number) => {
    if (!containerRef.current || !onMoveSlot) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.min(92, Math.max(8, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.min(92, Math.max(10, ((clientY - rect.top) / rect.height) * 100));
    onMoveSlot(slotIndex, Math.round(x * 10) / 10, Math.round(y * 10) / 10);
  };

  return (
    <div className={cn("w-full", className)}>
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-display font-bold text-slate-900 dark:text-white truncate">
          {teamName}
        </span>
        <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-400 dark:bg-slate-800">
          {formation}
        </span>
      </div>

      <div
        ref={containerRef}
        onPointerMove={(e) => {
          if (interactive && draggingSlot !== null) {
            e.preventDefault();
            updatePointerPos(e.clientX, e.clientY, draggingSlot);
          }
        }}
        onPointerUp={() => setDraggingSlot(null)}
        onPointerCancel={() => setDraggingSlot(null)}
        className={cn(
          "relative w-full overflow-hidden rounded-2xl border-2 border-emerald-900/40 shadow-inner select-none touch-none",
          compact ? "aspect-[3/3.6]" : "aspect-[3/4] max-h-[560px]"
        )}
        style={{
          background:
            "repeating-linear-gradient(180deg, #065F46 0%, #065F46 10%, #047857 10%, #047857 20%)",
        }}
        role="region"
        aria-label={`${teamName} ${formation} tactical pitch`}
      >
        {/* Crisp Architectural SVG Pitch Markings */}
        <svg
          viewBox="0 0 300 400"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
          aria-hidden="true"
        >
          {/* Outer boundary */}
          <rect x="12" y="12" width="276" height="376" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
          {/* Halfway line */}
          <line x1="12" y1="200" x2="288" y2="200" stroke="#FFFFFF" strokeWidth="1.4" />
          {/* Centre circle */}
          <circle cx="150" cy="200" r="38" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
          <circle cx="150" cy="200" r="2.5" fill="#FFFFFF" />
          {/* Top penalty box (attacking end) */}
          <rect x="72" y="12" width="156" height="60" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
          <rect x="108" y="12" width="84" height="22" fill="none" stroke="#FFFFFF" strokeWidth="1.3" />
          <circle cx="150" cy="52" r="2" fill="#FFFFFF" />
          <path d="M 118 72 A 38 38 0 0 0 182 72" fill="none" stroke="#FFFFFF" strokeWidth="1.3" />
          {/* Bottom penalty box (own goal) */}
          <rect x="72" y="328" width="156" height="60" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
          <rect x="108" y="366" width="84" height="22" fill="none" stroke="#FFFFFF" strokeWidth="1.3" />
          <circle cx="150" cy="348" r="2" fill="#FFFFFF" />
          <path d="M 118 328 A 38 38 0 0 1 182 328" fill="none" stroke="#FFFFFF" strokeWidth="1.3" />
          {/* Corner arcs */}
          <path d="M 12 20 A 8 8 0 0 0 20 12" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
          <path d="M 280 12 A 8 8 0 0 0 288 20" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
          <path d="M 12 380 A 8 8 0 0 1 20 388" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
          <path d="M 280 388 A 8 8 0 0 1 288 380" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
        </svg>

        {/* Subtle floodlight vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 50% 45%, rgba(16,185,129,0.08) 0%, rgba(2,6,23,0.28) 100%)",
          }}
        />

        {/* Direction indicator */}
        <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 rounded-full bg-slate-950/50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-widest text-emerald-100/80">
          Attack ↑
        </div>

        {/* Player Jersey Nodes */}
        {nodes.map((node) => {
          const isSelected = selectedSlotIndex === node.slotIndex;
          const isAssigned = node.playerId !== null;
          const nodeBg = node.isGoalkeeper ? "#D97706" : isAssigned ? safeColor : "rgba(15,23,42,0.75)";

          return (
            <button
              key={node.slotIndex}
              type="button"
              onClick={() => {
                onSelectSlot?.(node.slotIndex);
                if (!interactive && node.playerId !== null) {
                  setCardSlot((cur) => (cur === node.slotIndex ? null : node.slotIndex));
                }
              }}
              onPointerDown={(e) => {
                if (!interactive) return;
                (e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId);
                setDraggingSlot(node.slotIndex);
                onSelectSlot?.(node.slotIndex);
              }}
              style={{
                left: `${node.pitchX}%`,
                top: `${node.pitchY}%`,
                ...(interactive ? {} : { animationDelay: `${node.slotIndex * 60}ms` }),
              }}
              className={cn(
                "group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center focus:outline-none",
                !interactive && "animate-pop",
                interactive ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
                draggingSlot === node.slotIndex && "z-30 scale-110",
                isSelected && "z-20"
              )}
              title={
                node.fullName
                  ? `#${node.jerseyNumber ?? ""} ${node.fullName} (${node.positionLabel})`
                  : `Empty ${node.positionLabel} slot`
              }
            >
              <div className="relative">
                <div
                  className={cn(
                    "flex items-center justify-center rounded-full border-2 font-mono font-bold text-white shadow-lg transition-transform",
                    compact ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-xs sm:h-11 sm:w-11 sm:text-sm",
                    isSelected
                      ? "border-yellow-300 ring-4 ring-yellow-300/40 scale-105"
                      : isAssigned
                      ? "border-white group-hover:scale-105"
                      : "border-dashed border-white/70"
                  )}
                  style={{ backgroundColor: nodeBg }}
                >
                  {isAssigned ? node.jerseyNumber ?? "•" : "+"}
                </div>

                {node.isCaptain && (
                  <span
                    className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 font-mono text-[9px] font-black text-slate-950 ring-2 ring-white"
                    title="Team Captain"
                  >
                    C
                  </span>
                )}
                {node.isGoalkeeper && (
                  <span
                    className="absolute -left-1 -top-1 flex h-4 px-1 items-center justify-center rounded-full bg-slate-950 font-mono text-[8px] font-bold text-amber-300 ring-1 ring-amber-300"
                    title="Goalkeeper"
                  >
                    GK
                  </span>
                )}
              </div>

              <span className="mt-1 max-w-[78px] truncate rounded bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-semibold leading-tight text-white shadow">
                {isAssigned ? getShortPlayerName(node.fullName) : node.positionLabel}
              </span>
              {isAssigned && !compact && (
                <span className="text-[9px] font-mono font-semibold text-emerald-100 drop-shadow">
                  {node.positionLabel}
                </span>
              )}
            </button>
          );
        })}

        {/* Tap a player: profile card slides up from the bottom of the pitch */}
        {cardNode && (
          <div className="animate-unfold absolute inset-x-2 bottom-2 z-40 flex items-center gap-3 rounded-xl border border-white/15 bg-slate-950/92 p-3 text-white shadow-2xl backdrop-blur-md">
            {cardNode.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cardNode.photoUrl} alt={cardNode.fullName ?? "Player"} className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-amber-300" />
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-500 font-display text-2xl font-extrabold text-slate-950">
                {cardNode.jerseyNumber ?? "•"}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-xl font-bold uppercase leading-tight">{cardNode.fullName}</p>
              <p className="text-xs text-slate-300">
                #{cardNode.jerseyNumber ?? "-"} · {cardNode.positionLabel}
                {cardNode.isCaptain ? " · Captain" : ""}
              </p>
            </div>
            {cardNode.publicId && (
              <Link
                href={`/players/${cardNode.publicId}`}
                className="shrink-0 rounded-lg bg-amber-300 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200"
              >
                Profile
              </Link>
            )}
            <button
              type="button"
              aria-label="Close player card"
              onClick={() => setCardSlot(null)}
              className="shrink-0 rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {interactive && (
        <p className="mt-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
          Tap any jersey slot to assign or swap a player, or drag players directly across the pitch to fine-tune positions.
        </p>
      )}
    </div>
  );
}
