"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { WifiOff, RefreshCw, ArrowRight, Shield } from "lucide-react";
import {
  REQUIRED_FOOTER_DEDICATION,
  REQUIRED_FOOTER_POWERED_BY,
} from "@/lib/constants";

export default function OfflinePage() {
  const [cachedUrls, setCachedUrls] = useState<string[]>([]);
  const [online, setOnline] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      const ch = new MessageChannel();
      ch.port1.onmessage = (e) => {
        if (Array.isArray(e.data?.urls)) setCachedUrls(e.data.urls);
      };
      navigator.serviceWorker.controller.postMessage({ type: "GET_CACHED_PAGES" }, [ch.port2]);
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-12 text-white">
      <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900/90 p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
          <WifiOff className="h-8 w-8" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-extrabold">
          {online ? "Connection Restored!" : "You Are Currently Offline"}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {online
            ? "Your device is back online. Reload to fetch the latest live scores, fixtures, and standings."
            : "This specific page has not been saved for offline browsing yet. Previously visited public pages remain available below. Private management portals are never cached offline for security."}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <RefreshCw className="h-4 w-4" /> Retry Connection
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            Go Home
          </Link>
        </div>

        {cachedUrls.length > 0 && (
          <div className="mt-8 border-t border-slate-800 pt-6 text-left">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Available Offline on This Device ({cachedUrls.length})
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {cachedUrls.slice(0, 12).map((u) => (
                <li key={u}>
                  <Link
                    href={u}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-200 hover:border-emerald-500/50"
                  >
                    <span className="truncate font-mono">{u}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-8 flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <Shield className="h-3.5 w-3.5 text-emerald-400" />
          <span>
            {REQUIRED_FOOTER_DEDICATION} • {REQUIRED_FOOTER_POWERED_BY}
          </span>
        </div>
      </div>
    </div>
  );
}
