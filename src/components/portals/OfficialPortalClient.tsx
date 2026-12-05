"use client";

import React, { useEffect, useState } from "react";
import { ClipboardCheck, PlusCircle, AlertTriangle, CheckCircle2, Shield } from "lucide-react";
import { MatchStatusBadge, WorkflowBadge } from "@/components/ui/StatusBadge";
import { EVENT_TYPE_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";

export function OfficialPortalClient() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [matches, setMatches] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Event form
  const [evTeamId, setEvTeamId] = useState<string>("");
  const [evType, setEvType] = useState("goal");
  const [evMinute, setEvMinute] = useState("45");
  const [evAdded, setEvAdded] = useState("0");
  const [evHalf, setEvHalf] = useState("1H");
  const [evPlayerId, setEvPlayerId] = useState("");
  const [evRelatedId, setEvRelatedId] = useState("");
  const [evDesc, setEvDesc] = useState("");

  // Official match report form
  const [repHome, setRepHome] = useState("0");
  const [repAway, setRepAway] = useState("0");
  const [repNotes, setRepNotes] = useState("");
  const [repWeather, setRepWeather] = useState("");
  const [repAttendance, setRepAttendance] = useState("");
  const [postponeAlert, setPostponeAlert] = useState(false);

  // Match stats
  const [hPoss, setHPoss] = useState("50");
  const [hShots, setHShots] = useState("8");
  const [aShots, setAShots] = useState("7");
  const [hSot, setHSot] = useState("3");
  const [aSot, setASot] = useState("3");
  const [hCorners, setHCorners] = useState("4");
  const [aCorners, setACorners] = useState("4");
  const [hFouls, setHFouls] = useState("10");
  const [aFouls, setAFouls] = useState("10");

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/official/portal", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) setError(d.error || "Failed to load assignments.");
      else {
        const list = d.matches ?? [];
        setMatches(list);
        if (list.length > 0 && !selectedId) {
          selectMatch(list[0]);
        }
      }
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const selectMatch = (m: any) => {
    setSelectedId(m.id);
    setEvTeamId(String(m.homeTeam?.id ?? ""));
    setRepHome(String(m.homeScore ?? 0));
    setRepAway(String(m.awayScore ?? 0));
    setRepWeather(m.weatherNote ?? "");
    setRepAttendance(m.attendance != null ? String(m.attendance) : "");
    setRepNotes(m.officialReportNotes ?? "");
    if (m.statistics) {
      setHPoss(String(m.statistics.homePossession));
      setHShots(String(m.statistics.homeShots));
      setAShots(String(m.statistics.awayShots));
      setHSot(String(m.statistics.homeShotsOnTarget));
      setASot(String(m.statistics.awayShotsOnTarget));
      setHCorners(String(m.statistics.homeCorners));
      setACorners(String(m.statistics.awayCorners));
      setHFouls(String(m.statistics.homeFouls));
      setAFouls(String(m.statistics.awayFouls));
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const active = matches.find((m) => m.id === selectedId);

  const submitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    setError(null);
    setNotice(null);
    const res = await fetch("/api/official/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_event",
        matchId: active.id,
        teamId: Number(evTeamId),
        playerId: evPlayerId ? Number(evPlayerId) : null,
        relatedPlayerId: evRelatedId ? Number(evRelatedId) : null,
        eventType: evType,
        minute: Number(evMinute),
        addedTime: Number(evAdded),
        half: evHalf,
        description: evDesc,
      }),
    });
    const d = await res.json();
    if (!res.ok) setError(d.error || "Failed to record event.");
    else {
      setNotice(`Match event recorded (${d.approvalStatus}).`);
      setEvDesc("");
      await load();
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    setError(null);
    setNotice(null);
    const homePossVal = Math.min(100, Math.max(0, Number(hPoss)));
    const res = await fetch("/api/official/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_report",
        matchId: active.id,
        reportedHomeScore: Number(repHome),
        reportedAwayScore: Number(repAway),
        weatherNote: repWeather,
        attendance: repAttendance ? Number(repAttendance) : null,
        notes: repNotes,
        recommendPostponement: postponeAlert,
        stats: {
          homePossession: homePossVal,
          awayPossession: 100 - homePossVal,
          homeShots: Number(hShots),
          awayShots: Number(aShots),
          homeShotsOnTarget: Number(hSot),
          awayShotsOnTarget: Number(aSot),
          homeCorners: Number(hCorners),
          awayCorners: Number(aCorners),
          homeFouls: Number(hFouls),
          awayFouls: Number(aFouls),
        },
      }),
    });
    const d = await res.json();
    if (!res.ok) setError(d.error || "Failed to submit report.");
    else {
      setNotice("Official match report submitted for Competition Admin approval.");
      await load();
    }
  };

  if (loading) return <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />;

  const activeSquad =
    active && Number(evTeamId) === active.awayTeam?.id
      ? active.awaySquad ?? []
      : active?.homeSquad ?? [];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#0B1120] p-5 text-white">
        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
          Referee &amp; Match Commissioner Access
        </p>
        <h1 className="mt-1 font-display text-xl font-extrabold">Assigned Matches ({matches.length})</h1>
        <p className="text-xs text-slate-300">
          Record match events, statistics, postponements, incidents, and official match reports strictly for your assigned fixtures.
        </p>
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

      {matches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          <Shield className="mx-auto mb-2 h-8 w-8 text-slate-400" />
          No matches are currently assigned to your official account.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Assigned Matches List */}
          <div className="space-y-2.5 lg:col-span-4">
            {matches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMatch(m)}
                className={`w-full rounded-2xl border p-4 text-left text-xs transition ${
                  m.id === selectedId
                    ? "border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-500/20 dark:bg-emerald-950/30"
                    : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold text-slate-500 uppercase">
                    Match #{m.id} • {m.assignedRole.replace("_", " ")}
                  </span>
                  <MatchStatusBadge status={m.status} minute={m.minute} compact />
                </div>
                <p className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                  {m.homeTeam?.shortName} {m.homeScore} - {m.awayScore} {m.awayTeam?.shortName}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {formatDateTime(m.kickoffAt)} • {m.venueName}
                </p>
                <div className="mt-2">
                  <span className="text-[10px] text-slate-500 mr-1.5">Report:</span>
                  <WorkflowBadge status={m.officialReportStatus || "none"} />
                </div>
              </button>
            ))}
          </div>

          {/* Selected Match Controls */}
          {active && (
            <div className="space-y-6 lg:col-span-8">
              {/* Record Event */}
              <form
                onSubmit={(e) => void submitEvent(e)}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
                  <PlusCircle className="h-4 w-4 text-emerald-600" />
                  Record Match Event — {active.homeTeam?.shortName} vs {active.awayTeam?.shortName}
                </h2>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <select
                    value={evTeamId}
                    onChange={(e) => {
                      setEvTeamId(e.target.value);
                      setEvPlayerId("");
                      setEvRelatedId("");
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value={active.homeTeam?.id}>{active.homeTeam?.name}</option>
                    <option value={active.awayTeam?.id}>{active.awayTeam?.name}</option>
                  </select>
                  <select
                    value={evType}
                    onChange={(e) => setEvType(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {Object.entries(EVENT_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-1">
                    <input
                      type="number"
                      min={0}
                      max={130}
                      value={evMinute}
                      onChange={(e) => setEvMinute(e.target.value)}
                      placeholder="Min"
                      className="rounded-xl border border-slate-200 px-2 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={evAdded}
                      onChange={(e) => setEvAdded(e.target.value)}
                      placeholder="+Add"
                      className="rounded-xl border border-slate-200 px-2 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <select
                      value={evHalf}
                      onChange={(e) => setEvHalf(e.target.value)}
                      className="rounded-xl border border-slate-200 px-1.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="1H">1H</option>
                      <option value="2H">2H</option>
                      <option value="ET1">ET1</option>
                      <option value="ET2">ET2</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <select
                    value={evPlayerId}
                    onChange={(e) => setEvPlayerId(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">Primary Player (Scorer / Carded / Sub ON)</option>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {activeSquad.map((p: any) => (
                      <option key={p.playerId} value={p.playerId}>
                        #{p.jerseyNumber} {p.fullName} ({p.primaryPosition})
                      </option>
                    ))}
                  </select>
                  <select
                    value={evRelatedId}
                    onChange={(e) => setEvRelatedId(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">Secondary Player (Assist / Sub OFF)</option>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {activeSquad.map((p: any) => (
                      <option key={p.playerId} value={p.playerId}>
                        #{p.jerseyNumber} {p.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  placeholder="Official event note / foul / incident detail..."
                  value={evDesc}
                  onChange={(e) => setEvDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  Submit Match Event
                </button>

                {active.events?.length > 0 && (
                  <div className="border-t border-slate-100 pt-3 dark:border-slate-800 space-y-1.5 max-h-48 overflow-y-auto">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {active.events.map((ev: any) => (
                      <div key={ev.id} className="flex items-center justify-between text-xs">
                        <span>
                          <strong className="font-mono">{ev.minute}&apos;</strong>{" "}
                          {EVENT_TYPE_LABELS[ev.eventType] ?? ev.eventType} — {ev.playerName ?? "Team"}
                        </span>
                        <WorkflowBadge status={ev.approvalStatus} />
                      </div>
                    ))}
                  </div>
                )}
              </form>

              {/* Official Report + Stats */}
              <form
                onSubmit={(e) => void submitReport(e)}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
                  <ClipboardCheck className="h-4 w-4 text-emerald-600" />
                  Official Match Report &amp; Statistics
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500">
                      {active.homeTeam?.shortName} Score
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={repHome}
                      onChange={(e) => setRepHome(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500">
                      {active.awayTeam?.shortName} Score
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={repAway}
                      onChange={(e) => setRepAway(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500">Attendance</label>
                    <input
                      type="number"
                      min={0}
                      value={repAttendance}
                      onChange={(e) => setRepAttendance(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500">Weather</label>
                    <input
                      value={repWeather}
                      onChange={(e) => setRepWeather(e.target.value)}
                      placeholder="Clear, 24°C"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs sm:grid-cols-5">
                  <div>
                    <label className="text-[10px] text-slate-500">Home Poss %</label>
                    <input type="number" min={0} max={100} value={hPoss} onChange={(e) => setHPoss(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-1 font-mono dark:border-slate-700 dark:bg-slate-950" />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">Shots (H/A)</label>
                    <div className="flex gap-1">
                      <input type="number" min={0} value={hShots} onChange={(e) => setHShots(e.target.value)} className="w-1/2 rounded-lg border border-slate-200 px-1.5 py-1 font-mono dark:border-slate-700 dark:bg-slate-950" />
                      <input type="number" min={0} value={aShots} onChange={(e) => setAShots(e.target.value)} className="w-1/2 rounded-lg border border-slate-200 px-1.5 py-1 font-mono dark:border-slate-700 dark:bg-slate-950" />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">On Target</label>
                    <div className="flex gap-1">
                      <input type="number" min={0} value={hSot} onChange={(e) => setHSot(e.target.value)} className="w-1/2 rounded-lg border border-slate-200 px-1.5 py-1 font-mono dark:border-slate-700 dark:bg-slate-950" />
                      <input type="number" min={0} value={aSot} onChange={(e) => setASot(e.target.value)} className="w-1/2 rounded-lg border border-slate-200 px-1.5 py-1 font-mono dark:border-slate-700 dark:bg-slate-950" />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">Corners</label>
                    <div className="flex gap-1">
                      <input type="number" min={0} value={hCorners} onChange={(e) => setHCorners(e.target.value)} className="w-1/2 rounded-lg border border-slate-200 px-1.5 py-1 font-mono dark:border-slate-700 dark:bg-slate-950" />
                      <input type="number" min={0} value={aCorners} onChange={(e) => setACorners(e.target.value)} className="w-1/2 rounded-lg border border-slate-200 px-1.5 py-1 font-mono dark:border-slate-700 dark:bg-slate-950" />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">Fouls</label>
                    <div className="flex gap-1">
                      <input type="number" min={0} value={hFouls} onChange={(e) => setHFouls(e.target.value)} className="w-1/2 rounded-lg border border-slate-200 px-1.5 py-1 font-mono dark:border-slate-700 dark:bg-slate-950" />
                      <input type="number" min={0} value={aFouls} onChange={(e) => setAFouls(e.target.value)} className="w-1/2 rounded-lg border border-slate-200 px-1.5 py-1 font-mono dark:border-slate-700 dark:bg-slate-950" />
                    </div>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                  <input
                    type="checkbox"
                    checked={postponeAlert}
                    onChange={(e) => setPostponeAlert(e.target.checked)}
                  />
                  Flag postponement recommendation or serious match incident
                </label>

                <textarea
                  rows={4}
                  required
                  minLength={5}
                  value={repNotes}
                  onChange={(e) => setRepNotes(e.target.value)}
                  placeholder="Enter official referee report, stoppage notes, disciplinary remarks, or pitch incidents..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />

                <button
                  type="submit"
                  className="rounded-xl bg-[#0B1120] px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 dark:bg-emerald-600"
                >
                  Submit Official Match Report for Verification
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
