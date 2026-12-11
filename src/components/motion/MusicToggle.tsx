"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Music, VolumeX } from "lucide-react";
import { ambientMusic } from "@/lib/ambient-music";

const PREF_KEY = "ufl_music";
const SEEN_KEY = "ufl_music_seen";

/**
 * Floating music button. Browsers never allow sound to start by itself, so the
 * visitor taps once; after that their choice is remembered and the music resumes
 * on their next tap anywhere on the page.
 */
export function MusicToggle({ competitionName }: { competitionName: string }) {
  const [supported, setSupported] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [pending, setPending] = useState(false); // wants music, waiting for a first tap
  const [hint, setHint] = useState(false);
  const [welcome, setWelcome] = useState(false); // first-visit full-screen welcome

  const turnOn = useCallback(async () => {
    const ok = await ambientMusic.start();
    setPlaying(ok);
    setPending(false);
    if (ok) {
      try {
        localStorage.setItem(PREF_KEY, "on");
      } catch {
        /* storage blocked */
      }
    }
  }, []);

  const turnOff = useCallback(() => {
    ambientMusic.stop();
    setPlaying(false);
    setPending(false);
    try {
      localStorage.setItem(PREF_KEY, "off");
    } catch {
      /* storage blocked */
    }
  }, []);

  useEffect(() => {
    if (!ambientMusic.supported()) return;
    setSupported(true);

    let pref: string | null = null;
    try {
      pref = localStorage.getItem(PREF_KEY);
    } catch {
      /* ignore */
    }

    let cleanup: (() => void) | undefined;
    if (ambientMusic.running) {
      setPlaying(true);
    } else if (pref === "on") {
      setPending(true);
      const start = () => {
        void turnOn();
      };
      window.addEventListener("pointerdown", start, { once: true, capture: true });
      window.addEventListener("keydown", start, { once: true, capture: true });
      cleanup = () => {
        window.removeEventListener("pointerdown", start, true);
        window.removeEventListener("keydown", start, true);
      };
    } else if (pref === null) {
      let seen: string | null = null;
      try {
        seen = localStorage.getItem(SEEN_KEY);
      } catch {
        /* ignore */
      }
      if (seen !== "1") setWelcome(true);
    }

    const onVisibility = () => ambientMusic.setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      cleanup?.();
    };
  }, [turnOn]);

  const markSeen = () => {
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
  };
  const enterWithMusic = () => {
    markSeen();
    setWelcome(false);
    void turnOn();
  };
  const continueQuiet = useCallback(() => {
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
    setWelcome(false);
    turnOff();
  }, [turnOff]);

  useEffect(() => {
    if (!welcome) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") continueQuiet();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [welcome, continueQuiet]);

  if (!supported) return null;

  return (
    <>
      {welcome && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Welcome"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-slate-950 px-6 text-center text-white"
        >
          <div className="pitch-stripes pitch-stripes-pan pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="beam left-[-8%]" aria-hidden="true" />
          <div className="beam beam-b right-[-8%]" aria-hidden="true" />
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
            style={{
              background:
                "linear-gradient(180deg, rgba(15,89,56,0.5) 0%, rgba(8,18,29,0.96) 80%)",
            }}
          />
          <div className="relative max-w-md">
            <p className="animate-rise inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-300/10 px-3.5 py-1.5 text-xs font-semibold text-amber-200">
              <Music className="h-3.5 w-3.5" /> Best with sound
            </p>
            <p
              className="animate-rise mt-5 font-display text-6xl font-extrabold uppercase leading-[0.88] sm:text-8xl"
              style={{ animationDelay: "120ms" }}
            >
              {competitionName}
            </p>
            <p
              className="animate-rise mx-auto mt-5 max-w-xs text-base text-slate-300"
              style={{ animationDelay: "240ms" }}
            >
              Step into match day. Live scores, tables and fan polls, with soft stadium music.
            </p>
            <div className="animate-rise mt-9 flex flex-col items-center gap-3" style={{ animationDelay: "360ms" }}>
              <button
                type="button"
                onClick={enterWithMusic}
                autoFocus
                className="inline-flex w-full max-w-xs items-center justify-center gap-2.5 rounded-xl bg-amber-300 px-6 py-4 text-base font-bold text-slate-950 shadow-2xl shadow-amber-300/20 transition hover:bg-amber-200"
              >
                <Music className="h-5 w-5" /> Enter with music
              </button>
              <button
                type="button"
                onClick={continueQuiet}
                className="px-4 py-2 text-sm font-semibold text-slate-300 underline-offset-4 hover:text-white hover:underline"
              >
                Continue without music
              </button>
            </div>
          </div>
        </div>
      )}

    <div
      className="no-print fixed right-4 z-[65] flex items-center gap-2"
      style={{ bottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}
    >
      {hint && !playing && (
        <span className="animate-rise rounded-full bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-amber-200 shadow-lg ring-1 ring-white/15">
          Tap for soft music
        </span>
      )}
      <button
        type="button"
        onClick={() => {
          setHint(false);
          if (playing) turnOff();
          else void turnOn();
        }}
        aria-pressed={playing}
        aria-label={playing ? "Turn background music off" : "Turn background music on"}
        title={playing ? "Music on" : "Music off"}
        className={`relative flex h-12 items-center justify-center gap-2 rounded-full border px-4 shadow-xl backdrop-blur-md transition ${
          playing
            ? "border-amber-300/60 bg-slate-950/90 text-amber-300"
            : pending
            ? "animate-pulse border-amber-300/40 bg-slate-950/85 text-amber-200"
            : "border-white/15 bg-slate-950/85 text-slate-300 hover:text-white"
        }`}
      >
        {playing ? (
          <span className="flex h-5 items-end gap-[3px]" aria-hidden="true">
            <span className="eq-bar h-full w-[3px] rounded-full bg-amber-300" />
            <span className="eq-bar h-full w-[3px] rounded-full bg-amber-300 [animation-delay:-0.4s]" />
            <span className="eq-bar h-full w-[3px] rounded-full bg-amber-300 [animation-delay:-0.8s]" />
            <span className="eq-bar h-full w-[3px] rounded-full bg-amber-300 [animation-delay:-0.2s]" />
          </span>
        ) : pending ? (
          <Music className="h-5 w-5" />
        ) : (
          <VolumeX className="h-5 w-5" />
        )}
        <span className="text-xs font-bold">{playing ? "Music on" : pending ? "Tap to play" : "Music off"}</span>
      </button>
    </div>
    </>
  );
}
