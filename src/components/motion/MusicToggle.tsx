"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Music, VolumeX, Headphones, X } from "lucide-react";
import { ambientMusic } from "@/lib/ambient-music";
import { SONG, SONG_EMBED_URL } from "@/lib/song";

const PREF_KEY = "ufl_music";

/**
 * Small floating music pill. Browsers never allow sound to start by itself, so the
 * visitor taps it once; their choice is then remembered and the music resumes on
 * their next tap anywhere on the page.
 */
export function MusicToggle() {
  const [supported, setSupported] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [pending, setPending] = useState(false); // wants music, waiting for a first tap
  const [hint, setHint] = useState(false);
  const [songOpen, setSongOpen] = useState(false);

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
      setHint(true);
      const t = setTimeout(() => setHint(false), 7000);
      cleanup = () => clearTimeout(t);
    }

    const onVisibility = () => ambientMusic.setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      cleanup?.();
    };
  }, [turnOn]);

  useEffect(() => {
    if (!songOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSongOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [songOpen]);

  const toggleSong = () => {
    setHint(false);
    if (!songOpen) {
      // Never let our own music and the song play over each other
      ambientMusic.stop();
      setPlaying(false);
      setPending(false);
    }
    setSongOpen((v) => !v);
  };

  if (!supported) return null;

  return (
    <div
      className="no-print fixed right-4 z-[65] flex items-center gap-2"
      style={{ bottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}
    >
      {songOpen && (
        <div className="animate-unfold absolute bottom-full right-0 mb-3 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-white/15 bg-slate-950/95 p-3 shadow-2xl backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <p className="min-w-0 truncate text-xs font-semibold text-amber-200">
              {SONG.title} · {SONG.artists}
            </p>
            <button
              type="button"
              onClick={() => setSongOpen(false)}
              aria-label="Close the song player"
              className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <iframe
            title={`${SONG.title} on Spotify`}
            src={SONG_EMBED_URL}
            width="100%"
            height="80"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            className="block rounded-xl border-0"
          />
          <p className="mt-2 px-1 text-[10px] text-slate-500">Tap play in the player. Full song with Spotify login, otherwise a preview.</p>
        </div>
      )}
      {hint && !playing && !songOpen && (
        <span className="animate-rise rounded-full bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-amber-200 shadow-lg ring-1 ring-white/15">
          Tap for soft music
        </span>
      )}
      <button
        type="button"
        onClick={toggleSong}
        aria-pressed={songOpen}
        aria-label={`${songOpen ? "Close" : "Open"} the ${SONG.title} song player`}
        title={`${SONG.title} by ${SONG.artists}`}
        className={`flex h-12 w-12 items-center justify-center rounded-full border shadow-xl backdrop-blur-md transition ${
          songOpen
            ? "border-amber-300/60 bg-amber-300 text-slate-950"
            : "border-white/15 bg-slate-950/85 text-slate-300 hover:text-white"
        }`}
      >
        <Headphones className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={() => {
          setHint(false);
          setSongOpen(false);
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
  );
}
