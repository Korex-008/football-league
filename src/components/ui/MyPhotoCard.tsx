"use client";

import React, { useEffect, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { ImageUploader } from "@/components/ui/ImageUploader";

/**
 * "My profile picture" card shown at the top of every staff portal, so coaches,
 * managers, referees and editors can each add their own picture.
 */
export function MyPhotoCard({ fullName }: { fullName: string }) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const d = await res.json();
        setAvatarUrl(d?.user?.avatarUrl ?? null);
      } catch {
        /* ignore */
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const save = async (url: string | null) => {
    setMsg(null);
    const res = await fetch("/api/auth/avatar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ avatarUrl: url }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(d.error || "Could not save your picture.");
      return;
    }
    setAvatarUrl(d.avatarUrl ?? null);
    setMsg(url ? "Picture saved." : "Picture removed.");
    setOpen(false);
  };

  if (!loaded) return null;

  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={`${fullName} profile picture`}
              className="h-14 w-14 rounded-full object-cover ring-2 ring-amber-300"
            />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 font-display text-xl font-bold text-amber-300 ring-2 ring-amber-300/50 dark:bg-slate-800">
              {initials || "?"}
            </span>
          )}
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">My profile picture</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {avatarUrl ? "Shown on your account." : "Add a clear photo of yourself."}
              {msg ? ` ${msg}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-amber-400 dark:border-slate-700"
          >
            <Camera className="h-3.5 w-3.5" />
            {avatarUrl ? "Change" : "Add picture"}
          </button>
          {avatarUrl && (
            <button
              type="button"
              onClick={() => void save(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-600 dark:border-rose-500/40 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          )}
        </div>
      </div>
      {open && (
        <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <ImageUploader
            category="profile_photo"
            label="Choose a photo (JPG/PNG/WEBP, max 3MB)"
            showUrl={false}
            onUploaded={(url) => void save(url)}
          />
        </div>
      )}
    </div>
  );
}
