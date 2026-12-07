"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Shield, Lock, AlertCircle, KeyRound } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth/setup", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSetupOpen(Boolean(d.setupOpen)))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
      } else {
        const params = new URLSearchParams(window.location.search);
        const nextUrl = params.get("next");
        const safeNext =
          nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("//")
            ? nextUrl
            : data.redirectTo || "/account";
        router.push(safeNext);
        router.refresh();
      }
    } catch {
      setError("You appear to be offline. Portal login requires server verification.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-white">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-lg font-extrabold">Authorised Portal Sign-In</h1>
            <p className="text-xs text-slate-400">
              Admin • Coach • Match Official • Team Manager • Newsroom
            </p>
          </div>
        </div>

        {setupOpen && (
          <div className="mt-5 rounded-xl border border-amber-400/40 bg-amber-950/40 p-3.5 text-xs text-amber-200">
            <p className="font-bold">Initial Setup Required</p>
            <p className="mt-1">
              No Super Admin account exists yet (default passwords are never hardcoded).{" "}
              <Link href="/setup" className="font-bold underline text-white">
                Complete first-time setup →
              </Link>
            </p>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-slate-200">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@university.edu"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-semibold text-slate-200">
                Password
              </label>
              <Link
                href="/auth/reset-password"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:underline"
              >
                <KeyRound className="h-3 w-3" /> Reset password
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-emerald-500 disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {loading ? "Verifying session..." : "Sign In to Portal"}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-800 pt-4 text-center text-[11px] text-slate-500 space-y-2">
          <p>
            Protected by scrypt hashing, HttpOnly server-side PostgreSQL sessions, CSRF checks, and rate limiting. Never cached offline.
          </p>
          <Link href="/" className="inline-block font-semibold text-slate-300 hover:text-emerald-400">
            ← Back to Public Website
          </Link>
        </div>
      </div>
    </div>
  );
}
