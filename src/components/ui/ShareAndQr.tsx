"use client";

import React, { useState } from "react";
import { Share2, QrCode, Check, X, Download } from "lucide-react";

export function ShareButton({
  title,
  text,
  path,
  compact = false,
}: {
  title: string;
  text?: string;
  path: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = `${window.location.origin}${path}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, text: text ?? title, url });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      title="Share link"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600" />
          {!compact && <span>Copied</span>}
        </>
      ) : (
        <>
          <Share2 className="h-3.5 w-3.5" />
          {!compact && <span>Share</span>}
        </>
      )}
    </button>
  );
}

export function QrCodeButton({
  path,
  label,
  sublabel,
}: {
  path: string;
  label: string;
  sublabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const qrSrc = `/api/public/qr?path=${encodeURIComponent(path)}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <QrCode className="h-3.5 w-3.5 text-emerald-600" />
        <span>QR Code</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`QR code for ${label}`}
        >
          <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                Profile QR
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close QR modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
              {label}
            </h3>
            {sublabel && (
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">{sublabel}</p>
            )}
            <div className="mt-4 inline-flex rounded-2xl border border-slate-200 bg-white p-3 shadow-inner">
              <img src={qrSrc} alt={`QR code linking to ${label}`} className="h-48 w-48" />
            </div>
            <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
              Scan to open this verified public profile directly.
            </p>
            <a
              href={qrSrc}
              download={`qr-${path.replace(/[^a-zA-Z0-9]+/g, "-")}.svg`}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B1120] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" />
              Download SVG
            </a>
          </div>
        </div>
      )}
    </>
  );
}
