"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldCheck, LogOut, ArrowRight } from "lucide-react";
import type { AuthUser } from "@/lib/auth";

export function AccountClient({ user }: { user: AuthUser }) {
  const router = useRouter();
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const portalLinks = [
    user.roles.some((r) => r === "super_admin" || r === "competition_admin") && {
      href: "/admin",
      label: "Super Admin / Competition Dashboard",
    },
    user.roles.includes("coach") && { href: "/coach", label: "Coach Portal & Lineup Editor" },
    user.roles.includes("match_official") && { href: "/official", label: "Match Official Portal" },
    user.roles.includes("team_manager") && { href: "/manager", label: "Team Manager Portal" },
    user.roles.some((r) => r === "news_editor" || r === "super_admin" || r === "competition_admin") && {
      href: "/newsroom",
      label: "PRO / Newsroom Portal",
    },
  ].filter(Boolean) as Array<{ href: string; label: string }>;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, phone }),
    });
    if (res.ok) setNotice("Profile details updated.");
    else setError("Could not update profile.");
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const d = await res.json();
    if (res.ok) {
      setCurrentPassword("");
      setNewPassword("");
      setNotice(d.message || "Password updated.");
    } else {
      setError(d.error || "Password update failed.");
    }
  };

  const logoutAll = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ allDevices: true }),
    });
    router.push("/auth/login");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {user.mustChangePassword && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          <strong>Action Recommended:</strong> Your account was provisioned with a temporary password. Please update your password below.
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <form
          onSubmit={(e) => void saveProfile(e)}
          className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="font-display text-base font-extrabold">Profile Details</h2>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Email</label>
            <input
              type="email"
              value={user.email}
              disabled
              className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 dark:bg-emerald-600"
          >
            Save Profile
          </button>
        </form>

        <form
          onSubmit={(e) => void changePassword(e)}
          className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
            <KeyRound className="h-4 w-4 text-emerald-600" /> Change Password
          </h2>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              New Strong Password (10+ chars, upper, lower, digit)
            </label>
            <input
              type="password"
              required
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
            >
              Update Password
            </button>
            <button
              type="button"
              onClick={() => void logoutAll()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/40"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout All Devices
            </button>
          </div>
        </form>
      </div>

      {/* Authorised Portals & Permissions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
          <ShieldCheck className="h-4 w-4 text-emerald-600" /> Your Authorised Portals &amp; Roles
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {portalLinks.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-xs font-bold hover:border-emerald-500 dark:border-slate-800"
            >
              <span>{p.label}</span>
              <ArrowRight className="h-4 w-4 text-emerald-600" />
            </Link>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-1.5">
          {user.permissions.map((perm) => (
            <span
              key={perm}
              className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              {perm}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
