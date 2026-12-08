"use client";

import React, { useState } from "react";
import { Upload, CheckCircle2, AlertCircle } from "lucide-react";

export function ImageUploader({
  category,
  onUploaded,
  label = "Upload Image (JPG/PNG/WEBP, max 3MB)",
  showUrl = true,
}: {
  category: "team_logo" | "player_photo" | "profile_photo" | "news_cover" | "gallery" | "highlight_thumb";
  onUploaded: (url: string) => void;
  label?: string;
  showUrl?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneUrl, setDoneUrl] = useState<string | null>(null);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setDoneUrl(null);
    if (file.size > 3 * 1024 * 1024) {
      setError("File exceeds 3 MB limit.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", category);
      fd.append("altText", file.name);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed.");
      } else if (data.asset?.url) {
        setDoneUrl(data.asset.url);
        onUploaded(data.asset.url);
      }
    } catch {
      setError("Network error during upload.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
        <Upload className="h-3.5 w-3.5 text-emerald-600" />
        <span>{uploading ? "Validating & uploading..." : label}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => void handleChange(e)}
          disabled={uploading}
          className="sr-only"
        />
      </label>
      {doneUrl && showUrl && (
        <p className="flex items-center gap-1 text-[11px] text-emerald-600">
          <CheckCircle2 className="h-3.5 w-3.5" /> Saved metadata URL: {doneUrl}
        </p>
      )}
      {error && (
        <p className="flex items-center gap-1 text-[11px] text-rose-600">
          <AlertCircle className="h-3.5 w-3.5" /> {error}
        </p>
      )}
    </div>
  );
}
