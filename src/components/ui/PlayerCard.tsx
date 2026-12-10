import React from "react";
import { darken, readableInk, safeHex, withAlpha } from "@/lib/color-utils";

/** Collectible-style player card: rating, position, photo, name and real season stats. */
export function PlayerCard({
  name,
  position,
  jerseyNumber,
  photoUrl,
  teamName,
  teamColor,
  stats,
}: {
  name: string;
  position: string;
  jerseyNumber?: number | null;
  photoUrl?: string | null;
  teamName?: string;
  teamColor?: string;
  stats: Array<{ label: string; value: number }>;
}) {
  const base = safeHex(teamColor);
  const st = { from: base, to: darken(base, 0.55), ink: readableInk(base), glow: withAlpha(base, 0.55) };
  return (
    <div
      className="player-card relative mx-auto w-[260px] overflow-hidden rounded-[26px] p-[3px]"
      style={{
        background: `linear-gradient(150deg, ${st.from}, ${st.to})`,
        boxShadow: `0 18px 50px ${st.glow}, 0 0 0 1px rgba(255,255,255,0.25) inset`,
        color: st.ink,
      }}
    >
      <div
        className="relative h-[372px] overflow-hidden rounded-[23px]"
        style={{ background: `linear-gradient(165deg, ${st.from} 0%, ${st.to} 100%)` }}
      >
        {/* Diagonal pitch lines + team colour wash */}
        <div
          className="absolute inset-0 opacity-30"
          style={{
            background: `repeating-linear-gradient(115deg, rgba(255,255,255,0.35) 0 2px, transparent 2px 26px)`,
          }}
          aria-hidden="true"
        />
        <span className="card-shine pointer-events-none absolute inset-0" aria-hidden="true" />

        <div className="relative flex h-full flex-col px-5 pb-4 pt-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-display text-[56px] font-extrabold uppercase leading-[0.85]">{position}</p>
            </div>
            {jerseyNumber != null && (
              <span className="rounded-md bg-black/25 px-2 py-0.5 font-display text-xl font-extrabold text-white">
                #{jerseyNumber}
              </span>
            )}
          </div>

          <div className="mx-auto mt-1 flex h-[150px] w-[150px] items-center justify-center overflow-hidden rounded-full bg-black/15 ring-4 ring-white/40">
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl} alt={name} className="h-full w-full object-cover" />
            ) : (
              <span className="font-display text-7xl font-extrabold opacity-70">{name.trim().charAt(0)}</span>
            )}
          </div>

          <div className="mt-auto">
            <p className="truncate text-center font-display text-3xl font-extrabold uppercase leading-none">{name}</p>
            {teamName && <p className="mt-1 truncate text-center text-xs font-bold opacity-80">{teamName}</p>}
            <div className="mx-auto mt-3 h-px w-3/4 bg-black/25" />
            <div className="mt-2 grid grid-cols-4 gap-1 text-center">
              {stats.slice(0, 4).map((s) => (
                <div key={s.label}>
                  <p className="score-numeral text-2xl leading-none">{s.value}</p>
                  <p className="mt-0.5 text-[9px] font-bold leading-none opacity-80">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
