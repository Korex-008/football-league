import React from "react";
import Link from "next/link";
import { PublicShell } from "@/components/layout/PublicShell";

export default function NotFound() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <p className="font-mono text-5xl font-extrabold text-emerald-600">404</p>
        <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          Page Not Found
        </h1>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          The match, team, player ID, or article you requested does not exist or has been archived.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-xl bg-[#0B1120] px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-600"
        >
          Return to Home
        </Link>
      </div>
    </PublicShell>
  );
}
