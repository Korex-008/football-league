"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertTriangle, Users, UserPlus, Settings } from "lucide-react";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { WorkflowBadge } from "@/components/ui/StatusBadge";
import { MatchCard } from "@/components/ui/MatchCard";

export function ManagerPortalClient() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [homeGround, setHomeGround] = useState("");
  const [bio, setBio] = useState("");
  const [coachName, setCoachName] = useState("");
  const [managerName, setManagerName] = useState("");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [dob, setDob] = useState("");
  const [pos, setPos] = useState("MID");
  const [jersey, setJersey] = useState("22");
  const [notes, setNotes] = useState("");

  const [trPublicId, setTrPublicId] = useState("");
  const [trReason, setTrReason] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/manager/portal", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) setError(d.error || "Unable to load Team Manager portal.");
      else {
        setData(d);
        setHomeGround(d.team?.homeGround || "");
        setBio(d.team?.bio || "");
        setCoachName(d.team?.coachName || "");
        setManagerName(d.team?.managerName || "");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const updateInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/manager/portal", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ homeGround, bio, coachName, managerName }),
    });
    const d = await res.json();
    if (!res.ok) setError(d.error || "Update failed.");
    else {
      setNotice("Permitted team information saved.");
      await load();
    }
  };

  const requestReg = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/coach/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "registration",
        requestType: "new_registration",
        firstName,
        lastName,
        studentIdNumber: studentId || null,
        dateOfBirth: dob || null,
        primaryPosition: pos,
        jerseyNumber: Number(jersey),
        notes,
      }),
    });
    const d = await res.json();
    if (!res.ok) setError(d.error || "Could not submit request.");
    else {
      setNotice("Player registration request sent for administrator approval.");
      setFirstName("");
      setLastName("");
      setStudentId("");
      setDob("");
      setNotes("");
      await load();
    }
  };

  const requestTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/coach/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "transfer",
        playerPublicId: trPublicId,
        reason: trReason,
      }),
    });
    const d = await res.json();
    if (!res.ok) setError(d.error || "Could not submit transfer request.");
    else {
      setNotice("Transfer request sent for administrator review.");
      setTrPublicId("");
      setTrReason("");
      await load();
    }
  };

  if (loading) return <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />;
  if (!data?.team) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-800">
        {error || "No team assigned to your account."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div
        className="flex items-center gap-4 rounded-2xl p-5 text-white"
        style={{ background: `linear-gradient(135deg, #0B1120 0%, ${data.team.primaryColor}BB 100%)` }}
      >
        <TeamBadge
          name={data.team.name}
          shortName={data.team.shortName}
          logoUrl={data.team.logoUrl}
          primaryColor={data.team.primaryColor}
          size="lg"
        />
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
            Team Manager • Server-Scoped Assignment
          </p>
          <h1 className="font-display text-xl font-extrabold">{data.team.name}</h1>
          <p className="text-xs text-slate-200">
            Submit registration &amp; transfer requests and manage permitted team metadata. Admin approval cannot be bypassed.
          </p>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={(e) => void updateInfo(e)}
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="flex items-center gap-2 font-display text-sm font-extrabold">
            <Settings className="h-4 w-4 text-emerald-600" /> Permitted Team Details
          </h2>
          <input
            placeholder="Home Ground"
            value={homeGround}
            onChange={(e) => setHomeGround(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            placeholder="Coach Display Name"
            value={coachName}
            onChange={(e) => setCoachName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            placeholder="Manager Display Name"
            value={managerName}
            onChange={(e) => setManagerName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <textarea
            rows={4}
            placeholder="Club overview / bio..."
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#0B1120] px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 dark:bg-emerald-600"
          >
            Save Team Details
          </button>
        </form>

        <form
          onSubmit={(e) => void requestReg(e)}
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="flex items-center gap-2 font-display text-sm font-extrabold">
            <UserPlus className="h-4 w-4 text-emerald-600" /> New Player Registration
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder="First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input required placeholder="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <input placeholder="Student / Matric ID (Private)" value={studentId} onChange={(e) => setStudentId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          <div className="grid grid-cols-2 gap-2">
            <select value={pos} onChange={(e) => setPos(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950">
              <option value="GK">GK</option>
              <option value="DEF">DEF</option>
              <option value="MID">MID</option>
              <option value="FWD">FWD</option>
            </select>
            <input type="number" min={1} max={99} required value={jersey} onChange={(e) => setJersey(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <textarea rows={2} placeholder="Eligibility notes..." value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          <button type="submit" className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500">
            Submit for Approval
          </button>
        </form>

        <form
          onSubmit={(e) => void requestTransfer(e)}
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="font-display text-sm font-extrabold">Request Player Transfer</h2>
          <input required placeholder="Digital Player ID (e.g. UFL-2026-0020)" value={trPublicId} onChange={(e) => setTrPublicId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
          <textarea rows={3} required placeholder="Reason for transfer request..." value={trReason} onChange={(e) => setTrReason(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          <button type="submit" className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500">
            Submit Transfer Request
          </button>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
            <p className="text-[10px] font-bold uppercase text-slate-500">Submitted Requests</p>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data.registrationRequests ?? []).slice(0, 4).map((r: any) => (
              <div key={r.id} className="flex justify-between">
                <span className="truncate">{r.firstName} {r.lastName}</span>
                <WorkflowBadge status={r.status} />
              </div>
            ))}
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data.transferRequests ?? []).slice(0, 4).map((t: any) => (
              <div key={t.id} className="flex justify-between">
                <span>Transfer #{t.playerId}</span>
                <WorkflowBadge status={t.status} />
              </div>
            ))}
          </div>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 font-display text-sm font-extrabold mb-3">
            <Users className="h-4 w-4 text-emerald-600" /> Active Squad ({data.squad?.length ?? 0})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto text-xs">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data.squad ?? []).map((p: any) => (
              <div key={p.playerId} className="flex items-center justify-between py-2">
                <span>
                  <span className="font-mono font-bold text-slate-400 mr-2">#{p.jerseyNumber}</span>
                  <Link href={`/players/${p.publicId}`} target="_blank" className="font-semibold hover:text-emerald-600">
                    {p.fullName}
                  </Link>{" "}
                  <span className="font-mono text-[10px] text-slate-500">({p.primaryPosition})</span>
                </span>
                <WorkflowBadge status={p.registrationStatus} />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="font-display text-sm font-extrabold">Team Fixtures</h2>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {(data.fixtures ?? []).slice(0, 4).map((m: any) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      </div>
    </div>
  );
}
