"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePwa } from "@/components/pwa/PwaProvider";

interface Props {
  homeScore: number;
  awayScore: number;
  homeName: string;
  awayName: string;
  homeColor: string;
  awayColor: string;
  scorer?: string | null;
  enabled: boolean;
}

interface Flash {
  key: number;
  teamName: string;
  color: string;
  home: number;
  away: number;
  scorer: string | null;
}

/**
 * Full-screen "GOAL!" moment. Fires only when the score goes UP while the
 * page is open on a live match; never on first load. Tap to dismiss.
 */
export function GoalFlash({ homeScore, awayScore, homeName, awayName, homeColor, awayColor, scorer, enabled }: Props) {
  const { lowData } = usePwa();
  const prev = useRef<{ h: number; a: number } | null>(null);
  const [flash, setFlash] = useState<Flash | null>(null);

  useEffect(() => {
    const before = prev.current;
    prev.current = { h: homeScore, a: awayScore };
    if (!before || !enabled || lowData) return;

    const homeScored = homeScore > before.h;
    const awayScored = awayScore > before.a;
    if (!homeScored && !awayScored) return;

    const safe = (c: string) => (/^#[0-9a-fA-F]{6}$/.test(c) ? c : "#10B981");
    setFlash({
      key: Date.now(),
      teamName: (homeScored ? homeName : awayName).replace(" (Sample)", ""),
      color: safe(homeScored ? homeColor : awayColor),
      home: homeScore,
      away: awayScore,
      scorer: scorer ?? null,
    });
    try {
      navigator.vibrate?.([140, 70, 140]);
    } catch {
      /* not supported */
    }
  }, [homeScore, awayScore, enabled, lowData, homeName, awayName, homeColor, awayColor, scorer]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 5200);
    return () => clearTimeout(t);
  }, [flash]);

  if (!flash) return null;

  return (
    <div
      key={flash.key}
      role="status"
      aria-live="assertive"
      onClick={() => setFlash(null)}
      className="goal-overlay fixed inset-0 z-[90] flex cursor-pointer items-center justify-center overflow-hidden"
      style={{
        background: `radial-gradient(ellipse at center, ${flash.color}d9 0%, rgba(8,18,29,0.94) 70%)`,
      }}
    >
      <span className="goal-ring absolute h-40 w-40 rounded-full border-4 border-amber-300" aria-hidden="true" />
      <span className="goal-ring absolute h-40 w-40 rounded-full border-2 border-white/70 [animation-delay:180ms]" aria-hidden="true" />
      <div className="goal-text relative px-6 text-center text-white">
        <p className="font-display text-[26vw] font-extrabold uppercase leading-[0.85] drop-shadow-[0_6px_30px_rgba(0,0,0,0.5)] sm:text-[11rem]">
          Goal!
        </p>
        <p className="mt-3 font-display text-3xl font-bold uppercase text-amber-300 sm:text-5xl">{flash.teamName}</p>
        <p className="score-numeral mt-2 text-6xl sm:text-8xl">
          {flash.home}
          <span className="mx-3 text-white/40">-</span>
          {flash.away}
        </p>
        {flash.scorer && <p className="mt-3 text-lg font-semibold text-white/90">{flash.scorer}</p>}
        <p className="mt-6 text-xs text-white/60">Tap to close</p>
      </div>
    </div>
  );
}
