"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Lock, AlertCircle, CheckCircle2 } from "lucide-react";

export default function SetupPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [setupOpen, setSetupOpen] = useState(false);
  const [requiresToken, setRequiresToken] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/setup", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setSetupOpen(Boolean(data.setupOpen));
        setRequiresToken(Boolean(data.requiresSetupToken));
      })
      .catch(() => setError("Unable to verify setup status. Check database connection."))
      .finally(() => setChecking(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password, setupToken: setupToken || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Setup failed.");
      } else {
        router.push("/admin");
        router.refresh();
      }
    } catch {
      setError("Network error while creating initial Super Admin.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B1120] px-4 py-12 text-white">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-lg font-extrabold">First-Time Super Admin Setup</h1>
            <p className="text-xs text-slate-400">One-time secure bootstrap — no default passwords</p>
          </div>
        </div>

        {checking ? (
          <div className="mt-8 space-y-3 animate-pulse">
            <div className="h-10 rounded-xl bg-slate-800" />
            <div className="h-10 rounded-xl bg-slate-800" />
          </div>
        ) : !setupOpen ? (
          <div className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-5 text-center">
            <Lock className="mx-auto h-8 w-8 text-emerald-400" />
            <h2 className="mt-3 font-display text-base font-bold">Setup Permanently Locked</h2>
            <p className="mt-1.5 text-xs text-slate-300">
              A Super Admin account has already been initialized for this platform. For security, first-time bootstrap cannot be run again.
            </p>
            <Link
              href="/auth/login"
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Proceed to Portal Login
            </Link>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-[11px] text-slate-300 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              <span>
                No Super Admin exists yet. Once submitted, this endpoint locks automatically and creates an authenticated server-side session.
              </span>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-200">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Competition Administrator"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-200">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@university.edu"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-200">
                Strong Password
              </label>
              <input
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 10 chars, upper, lower & number"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-200">
                Confirm Password
              </label>
              <input
                type="password"
                required
                minLength={10}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500"
              />
            </div>

            {requiresToken && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-amber-300">
                  SETUP_TOKEN (Configured on Server)
                </label>
                <input
                  type="password"
                  required
                  value={setupToken}
                  onChange={(e) => setSetupToken(e.target.value)}
                  className="w-full rounded-xl border border-amber-500/40 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-white focus:border-amber-400"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {submitting ? "Creating Super Admin..." : "Initialize Super Admin Account"}
            </button>
          </form>
        )}

        <div className="mt-6 text-center text-xs text-slate-500">
          <Link href="/" className="hover:text-emerald-400">
            ← Return to Public Competition Website
          </Link>
        </div>
      </div>
    </div>
  );
}
