"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  WifiOff,
  RefreshCw,
  Download,
  Share,
  PlusSquare,
  X,
  CheckCircle2,
  SignalLow,
} from "lucide-react";
import { flushSupporterQueue, getQueuedActions } from "@/lib/offline-queue";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaContextValue {
  isOnline: boolean;
  isStandalone: boolean;
  canInstall: boolean;
  isIos: boolean;
  lowData: boolean;
  theme: "light" | "dark";
  queuedCount: number;
  updateAvailable: boolean;
  swRegistered: boolean;
  toggleLowData: () => void;
  toggleTheme: () => void;
  promptInstall: () => Promise<void>;
  openIosGuide: () => void;
  applyUpdate: () => void;
  syncQueueNow: () => Promise<void>;
}

const PwaContext = createContext<PwaContextValue>({
  isOnline: true,
  isStandalone: false,
  canInstall: false,
  isIos: false,
  lowData: false,
  theme: "light",
  queuedCount: 0,
  updateAvailable: false,
  swRegistered: false,
  toggleLowData: () => {},
  toggleTheme: () => {},
  promptInstall: async () => {},
  openIosGuide: () => {},
  applyUpdate: () => {},
  syncQueueNow: async () => {},
});

export function usePwa() {
  return useContext(PwaContext);
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [isStandalone, setIsStandalone] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [showIosModal, setShowIosModal] = useState(false);
  const [lowData, setLowData] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [queuedCount, setQueuedCount] = useState(0);
  const [syncToast, setSyncToast] = useState<string | null>(null);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [swRegistered, setSwRegistered] = useState(false);

  const syncQueueNow = useCallback(async () => {
    const res = await flushSupporterQueue();
    setQueuedCount(res.remaining);
    if (res.synced > 0) {
      setSyncToast(`Synced ${res.synced} queued supporter ${res.synced === 1 ? "action" : "actions"} back online.`);
      setTimeout(() => setSyncToast(null), 4500);
    }
  }, []);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = navigator.userAgent || "";
    const iosDevice = /iPad|iPhone|iPod/i.test(ua) && !("MSStream" in window);
    setIsIos(iosDevice);

    // Sync initial theme state
    const isDark = document.documentElement.classList.contains("dark");
    setTheme(isDark ? "dark" : "light");

    // Low-data mode preference (respect browser Save-Data header hint!)
    const savedLowData = localStorage.getItem("ufl_low_data");
    const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
    if (savedLowData === "1" || (savedLowData === null && conn?.saveData)) {
      setLowData(true);
    }

    setQueuedCount(getQueuedActions().length);

    const handleOnline = () => {
      setIsOnline(true);
      void syncQueueNow();
    };
    const handleOffline = () => setIsOnline(false);

    const handleQueueChange = (e: Event) => {
      const detail = (e as CustomEvent<{ count: number }>).detail;
      setQueuedCount(detail?.count ?? getQueuedActions().length);
    };

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setSyncToast("App installed successfully for standalone access.");
      setTimeout(() => setSyncToast(null), 4000);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("ufl:queue-changed", handleQueueChange);
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    // Register Service Worker safely
    if ("serviceWorker" in navigator) {
      let refreshing = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });

      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((registration) => {
          setSwRegistered(true);
          if (registration.waiting) {
            setWaitingWorker(registration.waiting);
          }
          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                setWaitingWorker(installing);
              }
            });
          });
          // Purge any accidental private routes check on boot
          registration.active?.postMessage({ type: "CLEAR_PRIVATE_CHECK" });
        })
        .catch(() => {
          setSwRegistered(false);
        });
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("ufl:queue-changed", handleQueueChange);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [syncQueueNow]);

  const toggleLowData = useCallback(() => {
    setLowData((prev) => {
      const next = !prev;
      localStorage.setItem("ufl_low_data", next ? "1" : "0");
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      localStorage.setItem("ufl_theme", next);
      return next;
    });
  }, []);

  const promptInstall = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowIosModal(true);
  }, [deferredPrompt]);

  const applyUpdate = useCallback(() => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  }, [waitingWorker]);

  return (
    <PwaContext.Provider
      value={{
        isOnline,
        isStandalone,
        canInstall: Boolean(deferredPrompt) || (!isStandalone && isIos),
        isIos,
        lowData,
        theme,
        queuedCount,
        updateAvailable: Boolean(waitingWorker),
        swRegistered,
        toggleLowData,
        toggleTheme,
        promptInstall,
        openIosGuide: () => setShowIosModal(true),
        applyUpdate,
        syncQueueNow,
      }}
    >
      {/* Offline banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="no-print sticky top-0 z-[70] flex flex-wrap items-center justify-center gap-2 bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>
            You are offline — showing previously cached public pages. Sensitive admin &amp; coach actions require reconnection.
          </span>
          {queuedCount > 0 && (
            <span className="rounded-full bg-amber-900/50 px-2 py-0.5 font-mono text-[11px]">
              {queuedCount} queued vote{queuedCount === 1 ? "" : "s"}
            </span>
          )}
        </div>
      )}

      {/* Low-Data active micro indicator */}
      {isOnline && lowData && (
        <div className="no-print flex items-center justify-center gap-2 bg-slate-900 px-3 py-1 text-[11px] font-medium text-emerald-300 border-b border-slate-800">
          <SignalLow className="h-3 w-3" />
          <span>Low-Data Mode active — decorative imagery &amp; live auto-refresh paused to save mobile data.</span>
          <button
            type="button"
            onClick={toggleLowData}
            className="underline decoration-emerald-400/60 hover:text-white"
          >
            Turn off
          </button>
        </div>
      )}

      {children}

      {/* Safe Update Available Notification */}
      {waitingWorker && (
        <div
          role="alert"
          className="no-print fixed bottom-4 right-4 z-[80] flex max-w-sm items-center gap-3 rounded-xl border border-emerald-500/40 bg-slate-950 p-3.5 text-white shadow-2xl"
        >
          <RefreshCw className="h-5 w-5 shrink-0 text-emerald-400" />
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-semibold">New version ready</p>
            <p className="text-slate-300">Reload safely to load the latest platform update without losing your session.</p>
          </div>
          <button
            type="button"
            onClick={applyUpdate}
            className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Update
          </button>
        </div>
      )}

      {/* Sync confirmation toast */}
      {syncToast && (
        <div
          role="status"
          className="no-print fixed bottom-4 left-4 z-[80] flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-slate-950 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{syncToast}</span>
        </div>
      )}

      {/* Install Guide Modal (iOS Safari + Desktop/Android fallback instructions) */}
      {showIosModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-pwa-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/icons/icon-192.png"
                  alt="App Icon"
                  className="h-12 w-12 rounded-xl border border-slate-200 dark:border-slate-700"
                />
                <div>
                  <h2 id="install-pwa-title" className="text-base font-bold text-slate-900 dark:text-white">
                    Install Competition App
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Standalone mode with offline fixture &amp; table caching
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIosModal(false)}
                aria-label="Close install instructions"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-xs text-slate-600 dark:text-slate-300">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Share className="h-3.5 w-3.5 text-emerald-600" />
                  iPhone &amp; iPad (Safari)
                </p>
                <ol className="mt-2 list-decimal space-y-1 pl-4">
                  <li>Open this site in <strong>Safari</strong> (iOS does not support automatic install prompts).</li>
                  <li>Tap the <strong>Share</strong> icon in the bottom or top toolbar.</li>
                  <li>
                    Scroll and tap{" "}
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <PlusSquare className="h-3 w-3" /> Add to Home Screen
                    </span>
                    .
                  </li>
                  <li>Tap <strong>Add</strong> to launch full-screen like a native app.</li>
                </ol>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Download className="h-3.5 w-3.5 text-emerald-600" />
                  Android Chrome &amp; Desktop (Chrome / Edge)
                </p>
                <p className="mt-1.5">
                  Open the browser menu (<strong>⋮</strong>) and choose <strong>Install app</strong> or{" "}
                  <strong>Add to Home screen</strong>, or click the install icon in the address bar over HTTPS.
                </p>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Note: Private Admin, Coach, Official, Manager, and Newsroom portals are never cached offline for security.
              </p>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowIosModal(false)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </PwaContext.Provider>
  );
}
