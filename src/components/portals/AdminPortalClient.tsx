"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  CheckSquare,
  Calendar,
  Shield,
  Users,
  Trophy,
  UserCog,
  Settings,
  ScrollText,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Copy,
  KeyRound,
  Newspaper,
  LockOpen,
} from "lucide-react";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { MatchStatusBadge, WorkflowBadge } from "@/components/ui/StatusBadge";
import { ImageUploader } from "@/components/ui/ImageUploader";
import { FootballPitch } from "@/components/ui/FootballPitch";
import { EVENT_TYPE_LABELS, TIE_BREAK_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";

type AdminTab =
  | "overview"
  | "approvals"
  | "matches"
  | "teams"
  | "players"
  | "competitions"
  | "users"
  | "settings"
  | "audit";

export function AdminPortalClient() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AdminTab>("overview");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [secretBanner, setSecretBanner] = useState<{ label: string; value: string } | null>(null);

  // Reject reason input map
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [previewLineupId, setPreviewLineupId] = useState<number | null>(null);

  // User form
  const [uName, setUName] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uRole, setURole] = useState("coach");
  const [uTeamId, setUTeamId] = useState("");

  // Team form
  const [tEditId, setTEditId] = useState<number | undefined>(undefined);
  const [tName, setTName] = useState("");
  const [tShort, setTShort] = useState("");
  const [tDept, setTDept] = useState("");
  const [tPrimary, setTPrimary] = useState("#059669");
  const [tSecondary, setTSecondary] = useState("#0F172A");
  const [tLogo, setTLogo] = useState("");
  const [tCoach, setTCoach] = useState("");
  const [tMgr, setTMgr] = useState("");
  const [tCompId, setTCompId] = useState("");

  // Player form
  const [pSearch, setPSearch] = useState("");
  const [pFirst, setPFirst] = useState("");
  const [pLast, setPLast] = useState("");
  const [pDob, setPDob] = useState("");
  const [pMatric, setPMatric] = useState("");
  const [pPos, setPPos] = useState("MID");
  const [pJersey, setPJersey] = useState("19");
  const [pTeamId, setPTeamId] = useState("");
  const [pPhoto, setPPhoto] = useState("");

  // Fixture form
  const [fCompId, setFCompId] = useState("");
  const [fHomeId, setFHomeId] = useState("");
  const [fAwayId, setFAwayId] = useState("");
  const [fVenueId, setFVenueId] = useState("");
  const [fKickoff, setFKickoff] = useState(() => {
    const d = new Date(Date.now() + 3 * 86400_000);
    return d.toISOString().slice(0, 16);
  });
  const [fStage, setFStage] = useState("regular");
  const [fRef, setFRef] = useState("");

  // Live Score Console state
  const [selMatchId, setSelMatchId] = useState<number>(0);
  const [mStatus, setMStatus] = useState("live");
  const [mMinute, setMMinute] = useState("0");
  const [mHomeScore, setMHomeScore] = useState("0");
  const [mAwayScore, setMAwayScore] = useState("0");
  const [mMotm, setMMotm] = useState("");
  const [mHighlight, setMHighlight] = useState("");
  const [mSummary, setMSummary] = useState("");

  // Quick match event form
  const [evTeamId, setEvTeamId] = useState("");
  const [evType, setEvType] = useState("goal");
  const [evMin, setEvMin] = useState("70");
  const [evPlayerId, setEvPlayerId] = useState("");
  const [evAssistId, setEvAssistId] = useState("");
  const [evDesc, setEvDesc] = useState("");

  // Assign official form
  const [offUserId, setOffUserId] = useState("");
  const [offName, setOffName] = useState("");
  const [offRole, setOffRole] = useState("referee");

  // Season / Competition / Venue forms
  const [sName, setSName] = useState("");
  const [sStart, setSStart] = useState("2026-10-01");
  const [sEnd, setSEnd] = useState("2027-05-30");
  const [vName, setVName] = useState("");
  const [vCode, setVCode] = useState("");
  const [vCap, setVCap] = useState("1000");

  // Rules editor for primary competition
  const [ruleCompId, setRuleCompId] = useState<number>(0);
  const [rWin, setRWin] = useState("3");
  const [rDraw, setRDraw] = useState("1");
  const [rLoss, setRLoss] = useState("0");
  const [rQual, setRQual] = useState("4");
  const [rRel, setRRel] = useState("2");
  const [rDeadline, setRDeadline] = useState("45");
  const [rMulti, setRMulti] = useState(false);

  // Branding & Announcements
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [brand, setBrand] = useState<any>(null);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annSev, setAnnSev] = useState("info");
  const [annAud, setAnnAud] = useState("public");
  const [annPwa, setAnnPwa] = useState(false);

  // Audit search
  const [auditFilter, setAuditFilter] = useState("");

  const showNotice = (msg: string) => {
    setError(null);
    setNotice(msg);
    setTimeout(() => setNotice(null), 5000);
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hydrateMatchConsole = (m: any) => {
    if (!m) return;
    setSelMatchId(m.id);
    setMStatus(m.status);
    setMMinute(String(m.minute ?? 0));
    setMHomeScore(String(m.homeScore ?? 0));
    setMAwayScore(String(m.awayScore ?? 0));
    setMMotm(m.motmPlayerId ? String(m.motmPlayerId) : "");
    setMHighlight(m.highlightUrl || "");
    setMSummary(m.reportSummary || "");
    setEvTeamId(String(m.homeTeamId));
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/bootstrap", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Failed to load Admin dashboard.");
        return;
      }
      setData(d);
      setBrand(d.branding);
      if (d.competitions?.[0]) {
        const c = d.competitions[0];
        setTCompId((prev) => prev || String(c.id));
        setFCompId((prev) => prev || String(c.id));
        setRuleCompId((prev) => {
          if (prev) return prev;
          setRWin(String(c.pointsWin));
          setRDraw(String(c.pointsDraw));
          setRLoss(String(c.pointsLoss));
          setRQual(String(c.qualificationSpots));
          setRRel(String(c.relegationSpots));
          setRDeadline(String(c.lineupDeadlineMinutes));
          setRMulti(Boolean(c.allowMultiTeamRegistration));
          return c.id;
        });
      }
      if (d.teams?.[0]) {
        setUTeamId((prev) => prev || String(d.teams[0].id));
        setPTeamId((prev) => prev || String(d.teams[0].id));
        setFHomeId((prev) => prev || String(d.teams[0].id));
        if (d.teams[1]) setFAwayId((prev) => prev || String(d.teams[1].id));
      }
      if (d.venues?.[0]) setFVenueId((prev) => prev || String(d.venues[0].id));
      if (d.matches?.length > 0 && !selMatchId) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const live = d.matches.find((m: any) => m.status === "live") ?? d.matches[0];
        hydrateMatchConsole(live);
      }
    } catch {
      setError("Network error while loading admin portal.");
    } finally {
      setLoading(false);
    }
  }, [selMatchId]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function apiPost(url: string, body: unknown, method: "POST" | "PATCH" = "POST") {
    setError(null);
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(d.error || "Operation failed.");
      return null;
    }
    return d;
  }

  if (loading && !data) {
    return <div className="h-80 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />;
  }
  if (!data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-800">
        {error || "Unable to load admin workspace."}
      </div>
    );
  }

  const isSuperAdmin = data.currentUser?.roles?.includes("super_admin");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const teamById = new Map<number, any>((data.teams ?? []).map((t: any) => [t.id, t]));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const compById = new Map<number, any>((data.competitions ?? []).map((c: any) => [c.id, c]));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const activeSeason = (data.seasons ?? []).find((s: any) => s.status === "active") ?? data.seasons?.[0];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const selectedMatch = (data.matches ?? []).find((m: any) => m.id === selMatchId);
  const totalPending =
    (data.kpis?.pendingLineups ?? 0) +
    (data.kpis?.pendingRegistrations ?? 0) +
    (data.kpis?.pendingTransfers ?? 0) +
    (data.kpis?.pendingReports ?? 0) +
    (data.kpis?.pendingEvents ?? 0);

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "approvals", label: "Approvals", icon: CheckSquare, badge: totalPending },
    { id: "matches", label: "Matches & Live", icon: Calendar },
    { id: "teams", label: "Teams", icon: Shield },
    { id: "players", label: "Players & IDs", icon: Users },
    { id: "competitions", label: "Seasons & Rules", icon: Trophy },
    ...(isSuperAdmin ? [{ id: "users" as AdminTab, label: "Users & Roles", icon: UserCog }] : []),
    { id: "settings", label: "Branding & PWA", icon: Settings },
    { id: "audit", label: "Audit Logs", icon: ScrollText },
  ];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pendingLineups = (data.lineups ?? []).filter((l: any) => l.status === "submitted");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pendingRegs = (data.registrationRequests ?? []).filter((r: any) => r.status === "pending");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pendingTransfers = (data.transferRequests ?? []).filter((t: any) => t.status === "pending");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pendingReports = (data.matches ?? []).filter((m: any) => m.officialReportStatus === "submitted");

  return (
    <div className="space-y-6">
      {/* Top Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  tab === item.id
                    ? "bg-slate-950 text-white dark:bg-emerald-600"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.badge != null && item.badge > 0 && (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 font-mono text-[9px] text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Sync
        </button>
      </div>

      {/* Notices & One-Time Generated Credential Display */}
      {secretBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-xs text-amber-950 dark:bg-amber-950/60 dark:text-amber-100">
          <div>
            <p className="font-bold">{secretBanner.label} (Shown ONCE — copy securely now):</p>
            <p className="mt-1 font-mono text-sm font-extrabold select-all">{secretBanner.value}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(secretBanner.value)}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white"
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
            <button
              type="button"
              onClick={() => setSecretBanner(null)}
              className="rounded-lg border border-amber-400 px-2.5 py-1.5 font-semibold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {/* ==================== 1. OVERVIEW & EXPORTS ==================== */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Active Teams", val: data.kpis.totalTeams, go: "teams" as AdminTab },
              { label: "Registered Players", val: data.kpis.totalPlayers, go: "players" as AdminTab },
              { label: "Live Matches", val: data.kpis.liveMatches, go: "matches" as AdminTab, accent: "text-rose-600" },
              { label: "Pending Lineups", val: data.kpis.pendingLineups, go: "approvals" as AdminTab, accent: "text-amber-600" },
              { label: "Registration Queue", val: data.kpis.pendingRegistrations, go: "approvals" as AdminTab },
              { label: "Transfer Queue", val: data.kpis.pendingTransfers, go: "approvals" as AdminTab },
              { label: "Pending Match Reports", val: data.kpis.pendingReports, go: "approvals" as AdminTab },
              { label: "Pending Official Events", val: data.kpis.pendingEvents, go: "approvals" as AdminTab },
            ].map((k) => (
              <button
                key={k.label}
                type="button"
                onClick={() => setTab(k.go)}
                className="rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className={`font-mono text-2xl font-extrabold tabular-nums ${k.accent ?? "text-slate-900 dark:text-white"}`}>
                  {k.val}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">{k.label}</p>
              </button>
            ))}
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center gap-2 font-display text-sm font-extrabold">
                <Download className="h-4 w-4 text-emerald-600" />
                Official Competition Reports &amp; Exports
              </h2>
              <div className="grid gap-2 sm:grid-cols-2 text-xs">
                <a href="/api/public/exports?type=standings" className="rounded-xl border border-slate-200 px-3 py-2.5 font-semibold hover:border-emerald-500 dark:border-slate-700">
                  Standings Table (CSV)
                </a>
                <a href="/api/public/exports?type=fixtures" className="rounded-xl border border-slate-200 px-3 py-2.5 font-semibold hover:border-emerald-500 dark:border-slate-700">
                  Fixtures &amp; Results (CSV)
                </a>
                <a href="/api/public/exports?type=stats" className="rounded-xl border border-slate-200 px-3 py-2.5 font-semibold hover:border-emerald-500 dark:border-slate-700">
                  Player Statistics (CSV)
                </a>
                <a href="/api/admin/exports?type=players" className="rounded-xl border border-amber-200 bg-amber-50/50 px-3 py-2.5 font-semibold hover:border-amber-500 dark:border-amber-900 dark:bg-amber-950/20">
                  Full Player Registry + Private IDs (CSV)
                </a>
                <a href="/api/admin/exports?type=audit" className="rounded-xl border border-slate-200 px-3 py-2.5 font-semibold hover:border-emerald-500 dark:border-slate-700">
                  Audit Logs (CSV)
                </a>
                <a href="/api/admin/exports?type=season_json" className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2.5 font-semibold hover:border-emerald-500 dark:border-emerald-900 dark:bg-emerald-950/20">
                  Competition Backup Snapshot (JSON)
                </a>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center gap-2 font-display text-sm font-extrabold">
                <Newspaper className="h-4 w-4 text-emerald-600" />
                Quick Portals &amp; Editorial Shortcuts
              </h2>
              <p className="text-xs text-slate-500">
                Administrators can open the PRO / Newsroom portal directly to publish match reports, announcements, and approved photo galleries.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/newsroom"
                  className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 dark:bg-emerald-600"
                >
                  Open Newsroom Portal →
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    if (!data.competitions?.[0]) return;
                    const r = await apiPost("/api/admin/competitions", {
                      kind: "recalculate",
                      competitionId: data.competitions[0].id,
                    });
                    if (r) showNotice("Standings and player/team statistics recalculated transactionally.");
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold hover:border-emerald-500 dark:border-slate-700"
                >
                  Recalculate Primary League Table
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. APPROVALS QUEUE ==================== */}
      {tab === "approvals" && (
        <div className="space-y-6">
          {/* Lineup Approvals */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-extrabold mb-3">
              Submitted Lineups Awaiting Review ({pendingLineups.length})
            </h2>
            {pendingLineups.length === 0 ? (
              <p className="text-xs text-slate-500">No pending coach lineups right now.</p>
            ) : (
              <div className="space-y-4">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {pendingLineups.map((l: any) => {
                  const tm = teamById.get(l.teamId);
                  const rKey = `lu-${l.id}`;
                  return (
                    <div key={l.id} className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-display font-bold text-sm">
                            {tm?.name ?? `Team #${l.teamId}`} — Match #{l.matchId} ({l.formation}, v{l.version})
                          </span>
                          <p className="text-slate-500">
                            Submitted {l.submittedAt ? formatDateTime(l.submittedAt) : "recently"} • {l.coachNotes || "No notes"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewLineupId(previewLineupId === l.id ? null : l.id)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold dark:border-slate-700"
                        >
                          {previewLineupId === l.id ? "Hide Pitch" : "Preview Pitch XI"}
                        </button>
                      </div>

                      {previewLineupId === l.id && (
                        <div className="max-w-xs">
                          <FootballPitch
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            nodes={(l.players ?? []).filter((p: any) => p.slotType === "starter")}
                            teamName={tm?.name ?? "Team"}
                            formation={l.formation}
                            primaryColor={tm?.primaryColor}
                            compact
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          placeholder="Approval note or rejection reason (required if rejecting)..."
                          value={reasons[rKey] ?? ""}
                          onChange={(e) => setReasons({ ...reasons, [rKey]: e.target.value })}
                          className="flex-1 min-w-[200px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiPost("/api/admin/approvals", {
                              kind: "lineup",
                              lineupId: l.id,
                              decision: "approved",
                              reason: reasons[rKey] ?? "",
                            });
                            if (r) {
                              showNotice(`Lineup #${l.id} approved and coach notified.`);
                              await load();
                            }
                          }}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-500"
                        >
                          Approve &amp; Publish
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiPost("/api/admin/approvals", {
                              kind: "lineup",
                              lineupId: l.id,
                              decision: "rejected",
                              reason: reasons[rKey] ?? "",
                            });
                            if (r) {
                              showNotice(`Lineup #${l.id} rejected with reason.`);
                              await load();
                            }
                          }}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white hover:bg-rose-500"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Unlock locked lineups utility */}
            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="mb-2 text-[11px] font-bold uppercase text-slate-500">Recent Approved / Locked Lineups</p>
              <div className="flex flex-wrap gap-2 text-xs">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(data.lineups ?? []).filter((l: any) => l.status === "approved" || l.status === "locked").slice(0, 8).map((l: any) => (
                  <span key={l.id} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1 dark:border-slate-700">
                    M#{l.matchId} {teamById.get(l.teamId)?.shortName} ({l.status})
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await apiPost("/api/admin/approvals", {
                            kind: "lineup",
                            lineupId: l.id,
                            decision: "unlocked",
                            reason: "Authorised admin correction unlock",
                          });
                          if (r) {
                            showNotice(`Unlocked lineup #${l.id} for correction.`);
                            await load();
                          }
                        }}
                        title="Unlock for authorised correction"
                        className="text-amber-600 hover:underline inline-flex items-center gap-0.5"
                      >
                        <LockOpen className="h-3 w-3" /> Unlock
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Player Registrations & Transfers */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-sm font-extrabold mb-3">
                Player Registration Requests ({pendingRegs.length})
              </h2>
              {pendingRegs.length === 0 ? (
                <p className="text-xs text-slate-500">No pending registration requests.</p>
              ) : (
                <div className="space-y-3">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {pendingRegs.map((req: any) => (
                    <div key={req.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2 dark:border-slate-800">
                      <p className="font-bold">
                        {req.firstName} {req.lastName} — #{req.jerseyNumber} {req.primaryPosition} ({teamById.get(req.teamId)?.shortName})
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Type: {req.requestType} • Matric: {req.studentIdNumber || "—"} • DOB: {req.dateOfBirth || "—"}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiPost("/api/admin/approvals", {
                              kind: "registration",
                              requestId: req.id,
                              decision: "approved",
                            });
                            if (r) {
                              showNotice(`Registration #${req.id} approved!`);
                              await load();
                            }
                          }}
                          className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white"
                        >
                          Approve &amp; Issue ID
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiPost("/api/admin/approvals", {
                              kind: "registration",
                              requestId: req.id,
                              decision: "rejected",
                              reviewNotes: "Eligibility verification required.",
                            });
                            if (r) {
                              showNotice(`Registration #${req.id} rejected.`);
                              await load();
                            }
                          }}
                          className="rounded-lg bg-rose-600 px-3 py-1 font-bold text-white"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-sm font-extrabold mb-3">
                Player Transfer Requests ({pendingTransfers.length})
              </h2>
              {pendingTransfers.length === 0 ? (
                <p className="text-xs text-slate-500">No pending transfer requests.</p>
              ) : (
                <div className="space-y-3">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {pendingTransfers.map((tr: any) => (
                    <div key={tr.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2 dark:border-slate-800">
                      <p className="font-bold">
                        Player #{tr.playerId}: {teamById.get(tr.fromTeamId)?.shortName} → {teamById.get(tr.toTeamId)?.shortName}
                      </p>
                      <p className="text-[11px] text-slate-500">{tr.reason}</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiPost("/api/admin/approvals", {
                              kind: "transfer",
                              requestId: tr.id,
                              decision: "approved",
                            });
                            if (r) {
                              showNotice(`Transfer #${tr.id} approved; prior history preserved.`);
                              await load();
                            }
                          }}
                          className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white"
                        >
                          Approve Transfer
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiPost("/api/admin/approvals", {
                              kind: "transfer",
                              requestId: tr.id,
                              decision: "rejected",
                            });
                            if (r) {
                              showNotice(`Transfer #${tr.id} rejected.`);
                              await load();
                            }
                          }}
                          className="rounded-lg bg-rose-600 px-3 py-1 font-bold text-white"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Pending Match Official Reports & Events */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="font-display text-sm font-extrabold">
              Pending Official Match Reports ({pendingReports.length}) &amp; Events ({data.pendingEvents?.length ?? 0})
            </h2>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {pendingReports.map((m: any) => (
              <div key={m.id} className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 text-xs space-y-2 dark:border-amber-900 dark:bg-amber-950/20">
                <p className="font-bold">
                  Match #{m.id}: {teamById.get(m.homeTeamId)?.shortName} vs {teamById.get(m.awayTeamId)?.shortName}
                </p>
                <p className="text-slate-700 dark:text-slate-300">{m.officialReportNotes}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await apiPost("/api/admin/matches", {
                        action: "review_official_report",
                        matchId: m.id,
                        decision: "approved",
                        approvePendingEvents: true,
                      });
                      if (r) {
                        showNotice(`Approved report & events for Match #${m.id}; standings recalculated.`);
                        await load();
                      }
                    }}
                    className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white"
                  >
                    Approve Report &amp; Recalculate
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await apiPost("/api/admin/matches", {
                        action: "review_official_report",
                        matchId: m.id,
                        decision: "rejected",
                        notes: "Please verify minute stamps.",
                      });
                      if (r) {
                        showNotice(`Returned report for Match #${m.id}.`);
                        await load();
                      }
                    }}
                    className="rounded-lg bg-rose-600 px-3 py-1 font-bold text-white"
                  >
                    Return to Official
                  </button>
                </div>
              </div>
            ))}

            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data.pendingEvents ?? []).map((ev: any) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                <span>
                  Match #{ev.matchId} • <strong className="font-mono">{ev.minute}&apos;</strong> {ev.eventType} ({ev.description || "Official entry"})
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiPost("/api/admin/matches", { action: "review_event", eventId: ev.id, decision: "approved" });
                      await load();
                    }}
                    className="rounded-md bg-emerald-600 px-2.5 py-1 font-bold text-white"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiPost("/api/admin/matches", { action: "review_event", eventId: ev.id, decision: "rejected" });
                      await load();
                    }}
                    className="rounded-md bg-rose-600 px-2.5 py-1 font-bold text-white"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* ==================== 3. MATCHES & LIVE SCORE CONSOLE ==================== */}
      {tab === "matches" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            {/* Live / Official Score Editor */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-extrabold">
                  Official Score &amp; Live Match Console
                </h2>
                {selectedMatch && <MatchStatusBadge status={selectedMatch.status} minute={selectedMatch.minute} compact />}
              </div>

              <select
                value={selMatchId}
                onChange={(e) => {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const m = (data.matches ?? []).find((x: any) => x.id === Number(e.target.value));
                  hydrateMatchConsole(m);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-950"
              >
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(data.matches ?? []).map((m: any) => (
                  <option key={m.id} value={m.id}>
                    #{m.id} — {teamById.get(m.homeTeamId)?.shortName} {m.homeScore}-{m.awayScore}{" "}
                    {teamById.get(m.awayTeamId)?.shortName} [{m.status.toUpperCase()}] ({compById.get(m.competitionId)?.shortName})
                  </option>
                ))}
              </select>

              {selectedMatch && (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-500">Status</label>
                      <select
                        value={mStatus}
                        onChange={(e) => setMStatus(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 font-semibold dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="live">LIVE</option>
                        <option value="half_time">Half-Time</option>
                        <option value="full_time">Full-Time (Recalc)</option>
                        <option value="postponed">Postponed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-500">Minute</label>
                      <input type="number" min={0} max={130} value={mMinute} onChange={(e) => setMMinute(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono font-bold dark:border-slate-700 dark:bg-slate-950" />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-500">{teamById.get(selectedMatch.homeTeamId)?.shortName} Goals</label>
                      <input type="number" min={0} max={50} value={mHomeScore} onChange={(e) => setMHomeScore(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-base font-extrabold dark:border-slate-700 dark:bg-slate-950" />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-500">{teamById.get(selectedMatch.awayTeamId)?.shortName} Goals</label>
                      <input type="number" min={0} max={50} value={mAwayScore} onChange={(e) => setMAwayScore(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-base font-extrabold dark:border-slate-700 dark:bg-slate-950" />
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 text-xs">
                    <select value={mMotm} onChange={(e) => setMMotm(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                      <option value="">Official Man of the Match (optional)</option>
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {(data.players ?? [])
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        .filter((p: any) => p.activeMembership?.teamId === selectedMatch.homeTeamId || p.activeMembership?.teamId === selectedMatch.awayTeamId)
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        .map((p: any) => (
                          <option key={p.id} value={p.id}>
                            {p.fullName} ({teamById.get(p.activeMembership?.teamId)?.shortName})
                          </option>
                        ))}
                    </select>
                    <input placeholder="Approved Highlights URL (optional)" value={mHighlight} onChange={(e) => setMHighlight(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                  </div>

                  <textarea rows={2} placeholder="Official match report summary..." value={mSummary} onChange={(e) => setMSummary(e.target.value)} className="w-full rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950" />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await apiPost("/api/admin/matches", {
                          action: "update_score",
                          matchId: selectedMatch.id,
                          status: mStatus,
                          minute: Number(mMinute),
                          homeScore: Number(mHomeScore),
                          awayScore: Number(mAwayScore),
                          motmPlayerId: mMotm ? Number(mMotm) : null,
                          highlightUrl: mHighlight || null,
                          reportSummary: mSummary || null,
                        });
                        if (r) {
                          showNotice(`Match #${selectedMatch.id} updated & broadcasted via SSE. Standings recalculated if Full-Time.`);
                          await load();
                        }
                      }}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      Save Official Score &amp; Status
                    </button>
                    <Link href={`/matches/${selectedMatch.id}`} target="_blank" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">
                      Open Public Match Centre →
                    </Link>
                  </div>

                  {/* Quick Approved Match Event Entry */}
                  <div className="border-t border-slate-100 pt-4 space-y-2.5 dark:border-slate-800">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Log Official Match Event (Auto-increments score for goals)
                    </h3>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <select value={evTeamId} onChange={(e) => setEvTeamId(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-950">
                        <option value={selectedMatch.homeTeamId}>{teamById.get(selectedMatch.homeTeamId)?.shortName}</option>
                        <option value={selectedMatch.awayTeamId}>{teamById.get(selectedMatch.awayTeamId)?.shortName}</option>
                      </select>
                      <select value={evType} onChange={(e) => setEvType(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-950">
                        {Object.entries(EVENT_TYPE_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                      <input type="number" min={0} max={130} value={evMin} onChange={(e) => setEvMin(e.target.value)} placeholder="Min" className="rounded-lg border border-slate-200 px-2 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <select value={evPlayerId} onChange={(e) => setEvPlayerId(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-950">
                        <option value="">Primary player...</option>
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {(data.players ?? []).filter((p: any) => String(p.activeMembership?.teamId) === evTeamId).map((p: any) => (
                          <option key={p.id} value={p.id}>#{p.activeMembership?.jerseyNumber} {p.fullName}</option>
                        ))}
                      </select>
                      <select value={evAssistId} onChange={(e) => setEvAssistId(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-950">
                        <option value="">Assist / Sub Off...</option>
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {(data.players ?? []).filter((p: any) => String(p.activeMembership?.teamId) === evTeamId).map((p: any) => (
                          <option key={p.id} value={p.id}>#{p.activeMembership?.jerseyNumber} {p.fullName}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <input placeholder="Event note..." value={evDesc} onChange={(e) => setEvDesc(e.target.value)} className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await apiPost("/api/admin/matches", {
                            action: "add_event",
                            matchId: selectedMatch.id,
                            teamId: Number(evTeamId),
                            playerId: evPlayerId ? Number(evPlayerId) : null,
                            relatedPlayerId: evAssistId ? Number(evAssistId) : null,
                            eventType: evType,
                            minute: Number(evMin),
                            half: Number(evMin) <= 45 ? "1H" : "2H",
                            description: evDesc,
                            autoIncrementScore: true,
                          });
                          if (r) {
                            showNotice(`Recorded ${evType} at ${evMin}'.`);
                            setEvDesc("");
                            await load();
                          }
                        }}
                        className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-bold text-white dark:bg-emerald-600"
                      >
                        + Add Event
                      </button>
                    </div>
                  </div>

                  {/* Assign Match Official */}
                  <div className="border-t border-slate-100 pt-4 space-y-2 dark:border-slate-800">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Assign Match Official
                    </h3>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <select
                        value={offUserId}
                        onChange={(e) => {
                          setOffUserId(e.target.value);
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          const u = (data.users ?? []).find((x: any) => String(x.id) === e.target.value);
                          if (u) setOffName(u.fullName);
                        }}
                        className="rounded-lg border border-slate-200 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="">Account (optional)</option>
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {(data.users ?? []).filter((u: any) => u.roles.includes("match_official")).map((u: any) => (
                          <option key={u.id} value={u.id}>{u.fullName}</option>
                        ))}
                      </select>
                      <input placeholder="Official name" value={offName} onChange={(e) => setOffName(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-950" />
                      <select value={offRole} onChange={(e) => setOffRole(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-950">
                        <option value="referee">Referee</option>
                        <option value="assistant_1">Assistant 1</option>
                        <option value="assistant_2">Assistant 2</option>
                        <option value="fourth_official">4th Official</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!offName.trim()) return;
                        const r = await apiPost("/api/admin/matches", {
                          action: "assign_official",
                          matchId: selectedMatch.id,
                          userId: offUserId ? Number(offUserId) : null,
                          officialName: offName,
                          role: offRole,
                        });
                        if (r) {
                          showNotice(`Assigned ${offName} to Match #${selectedMatch.id}.`);
                          setOffName("");
                          await load();
                        }
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:border-emerald-500 dark:border-slate-700"
                    >
                      Assign Official
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Schedule New Fixture */}
          <div className="lg:col-span-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const comp = compById.get(Number(fCompId));
                const r = await apiPost("/api/admin/matches", {
                  action: "create_fixture",
                  competitionId: Number(fCompId),
                  seasonId: comp?.seasonId ?? activeSeason?.id,
                  venueId: fVenueId ? Number(fVenueId) : null,
                  homeTeamId: Number(fHomeId),
                  awayTeamId: Number(fAwayId),
                  stage: fStage,
                  kickoffAt: new Date(fKickoff).toISOString(),
                  refereeName: fRef || null,
                });
                if (r) {
                  showNotice(`Scheduled new fixture Match #${r.match.id} and notified both teams.`);
                  await load();
                }
              }}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="font-display text-base font-extrabold">Schedule New Fixture</h2>
              <select value={fCompId} onChange={(e) => setFCompId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(data.competitions ?? []).map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <select value={fHomeId} onChange={(e) => setFHomeId(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(data.teams ?? []).map((t: any) => (
                    <option key={t.id} value={t.id}>H: {t.shortName} — {t.name.slice(0, 18)}</option>
                  ))}
                </select>
                <select value={fAwayId} onChange={(e) => setFAwayId(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(data.teams ?? []).map((t: any) => (
                    <option key={t.id} value={t.id}>A: {t.shortName} — {t.name.slice(0, 18)}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <select value={fVenueId} onChange={(e) => setFVenueId(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(data.venues ?? []).map((v: any) => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </select>
                <select value={fStage} onChange={(e) => setFStage(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                  <option value="regular">Regular League</option>
                  <option value="group">Group Stage</option>
                  <option value="quarter_final">Quarter-Final</option>
                  <option value="semi_final">Semi-Final</option>
                  <option value="final">Final</option>
                </select>
              </div>
              <input type="datetime-local" required value={fKickoff} onChange={(e) => setFKickoff(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
              <input placeholder="Referee Name (optional)" value={fRef} onChange={(e) => setFRef(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
              <button type="submit" className="w-full rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 dark:bg-emerald-600">
                Create Fixture &amp; Notify Coaches
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== 4. TEAMS CRUD ==================== */}
      {tab === "teams" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await apiPost(
                "/api/admin/teams",
                {
                  id: tEditId,
                  name: tName,
                  shortName: tShort,
                  department: tDept || "University Department",
                  primaryColor: tPrimary,
                  secondaryColor: tSecondary,
                  logoUrl: tLogo || null,
                  coachName: tCoach || null,
                  managerName: tMgr || null,
                  competitionId: tCompId ? Number(tCompId) : null,
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  status: (tEditId && (data.teams ?? []).find((x: any) => x.id === tEditId)?.status) || "active",
                  isSample: false,
                },
                tEditId ? "PATCH" : "POST"
              );
              if (r) {
                showNotice(`${tEditId ? "Updated" : "Created"} team ${r.team.name}.`);
                setTEditId(undefined);
                setTName("");
                setTShort("");
                setTDept("");
                setTLogo("");
                setTCoach("");
                setTMgr("");
                await load();
              }
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit dark:border-slate-800 dark:bg-slate-900 lg:col-span-4"
          >
            <h2 className="font-display text-base font-extrabold">
              {tEditId ? `Edit Team #${tEditId}` : "Create Team"}
            </h2>
            <input required placeholder="Team Name" value={tName} onChange={(e) => setTName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <div className="grid grid-cols-2 gap-2">
              <input required maxLength={6} placeholder="Code (e.g. MCT)" value={tShort} onChange={(e) => setTShort(e.target.value.toUpperCase())} className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
              <input placeholder="Department" value={tDept} onChange={(e) => setTDept(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-1.5 dark:border-slate-700">
                <input type="color" value={tPrimary} onChange={(e) => setTPrimary(e.target.value)} className="h-6 w-6 rounded border-0" />
                <span>Primary</span>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-1.5 dark:border-slate-700">
                <input type="color" value={tSecondary} onChange={(e) => setTSecondary(e.target.value)} className="h-6 w-6 rounded border-0" />
                <span>Secondary</span>
              </label>
            </div>
            <input placeholder="Coach Display Name" value={tCoach} onChange={(e) => setTCoach(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input placeholder="Manager Display Name" value={tMgr} onChange={(e) => setTMgr(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <select value={tCompId} onChange={(e) => setTCompId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950">
              <option value="">Enroll in competition...</option>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data.competitions ?? []).map((c: any) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input placeholder="Logo URL (or upload below)" value={tLogo} onChange={(e) => setTLogo(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <ImageUploader category="team_logo" label="Upload Team Crest" onUploaded={(url) => setTLogo(url)} />
            <div className="flex gap-2">
              <button type="submit" className="flex-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500">
                {tEditId ? "Update Team" : "Create Team"}
              </button>
              {tEditId && (
                <button type="button" onClick={() => setTEditId(undefined)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs">
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-8 h-fit">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data.teams ?? []).map((t: any) => (
              <div key={t.id} className={`flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 ${t.status === "archived" ? "opacity-60" : ""}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <TeamBadge name={t.name} shortName={t.shortName} logoUrl={t.logoUrl} primaryColor={t.primaryColor} secondaryColor={t.secondaryColor} size="md" />
                  <div className="min-w-0">
                    <p className="font-display font-bold truncate">{t.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {t.department}
                      {t.status === "archived" ? " • Archived" : ""}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    const archiving = t.status !== "archived";
                    if (archiving && !window.confirm(`Archive ${t.name}? It will disappear from the public site but its matches and stats are kept.`)) return;
                    const r = await apiPost("/api/admin/teams/status", { id: t.id, status: archiving ? "archived" : "active" });
                    if (r) {
                      showNotice(`${archiving ? "Archived" : "Restored"} ${t.name}.`);
                      await load();
                    }
                  }}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:border-amber-400 dark:border-slate-700"
                >
                  {t.status === "archived" ? "Restore" : "Archive"}
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Permanently delete ${t.name}? This cannot be undone.`)) return;
                      setError(null);
                      const res = await fetch(`/api/admin/teams?id=${t.id}`, { method: "DELETE" });
                      const d = await res.json().catch(() => ({}));
                      if (!res.ok) {
                        setError(d.error || "Could not delete the team.");
                        return;
                      }
                      showNotice(`Deleted ${t.name}.`);
                      await load();
                    }}
                    className="rounded-lg border border-rose-300 px-2.5 py-1 font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    Delete
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setTEditId(t.id);
                    setTName(t.name);
                    setTShort(t.shortName);
                    setTDept(t.department);
                    setTPrimary(t.primaryColor);
                    setTSecondary(t.secondaryColor);
                    setTLogo(t.logoUrl || "");
                    setTCoach(t.coachName || "");
                    setTMgr(t.managerName || "");
                  }}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:border-emerald-500 dark:border-slate-700"
                >
                  Edit
                </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== 5. DIGITAL PLAYER ID REGISTRY ==================== */}
      {tab === "players" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await apiPost("/api/admin/players", {
                firstName: pFirst,
                lastName: pLast,
                dateOfBirth: pDob || null,
                studentIdNumber: pMatric || null,
                primaryPosition: pPos,
                jerseyNumber: Number(pJersey),
                teamId: Number(pTeamId),
                seasonId: activeSeason?.id,
                photoUrl: pPhoto || null,
                isSample: false,
              });
              if (r) {
                showNotice(`Registered ${r.player.fullName} with permanent ID ${r.player.publicId}!`);
                setPFirst("");
                setPLast("");
                setPDob("");
                setPMatric("");
                setPPhoto("");
                await load();
              }
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit dark:border-slate-800 dark:bg-slate-900 lg:col-span-4"
          >
            <h2 className="font-display text-base font-extrabold">Register New Player</h2>
            <p className="text-[11px] text-slate-500">
              Automatically assigns a permanent Digital ID (`UFL-YYYY-NNNN`) and prevents duplicate student ID or name+DOB records.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="First Name" value={pFirst} onChange={(e) => setPFirst(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
              <input required placeholder="Last Name" value={pLast} onChange={(e) => setPLast(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <input placeholder="Student / Matric ID (Private, hashed for dedupe)" value={pMatric} onChange={(e) => setPMatric(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input type="date" value={pDob} onChange={(e) => setPDob(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <select value={pTeamId} onChange={(e) => setPTeamId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data.teams ?? []).map((t: any) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select value={pPos} onChange={(e) => setPPos(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950">
                <option value="GK">GK</option>
                <option value="DEF">DEF</option>
                <option value="MID">MID</option>
                <option value="FWD">FWD</option>
              </select>
              <input type="number" min={1} max={99} required value={pJersey} onChange={(e) => setPJersey(e.target.value)} placeholder="Jersey #" className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <ImageUploader category="player_photo" label="Upload Photo" onUploaded={(url) => setPPhoto(url)} />
            <button type="submit" className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500">
              Issue Permanent Player ID
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4 dark:border-slate-800">
              <span className="font-display text-sm font-extrabold">
                Registry ({data.players?.length ?? 0})
              </span>
              <input
                type="search"
                value={pSearch}
                onChange={(e) => setPSearch(e.target.value)}
                placeholder="Search ID, name, student #..."
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="max-h-[520px] overflow-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                    <th className="py-2.5 pl-4">Digital ID</th>
                    <th className="px-2 py-2.5">Name</th>
                    <th className="px-2 py-2.5">Team</th>
                    <th className="px-2 py-2.5">Student ID (Private)</th>
                    <th className="px-2 py-2.5">Status</th>
                    <th className="py-2.5 pr-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(data.players ?? [])
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    .filter((p: any) => {
                      const q = pSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        p.publicId.toLowerCase().includes(q) ||
                        p.fullName.toLowerCase().includes(q) ||
                        (p.studentIdNumber || "").toLowerCase().includes(q)
                      );
                    })
                    .slice(0, 60)
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    .map((p: any) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pl-4 font-mono text-emerald-600">
                          <Link href={`/players/${p.publicId}`} target="_blank" className="hover:underline">
                            {p.publicId}
                          </Link>
                        </td>
                        <td className="px-2 py-2.5 font-semibold">{p.fullName} ({p.primaryPosition})</td>
                        <td className="px-2 py-2.5">
                          {p.activeMembership ? `${teamById.get(p.activeMembership.teamId)?.shortName ?? "?"} #${p.activeMembership.jerseyNumber}` : "—"}
                        </td>
                        <td className="px-2 py-2.5 font-mono text-[10px] text-slate-500">{p.studentIdNumber || "—"}</td>
                        <td className="px-2 py-2.5"><WorkflowBadge status={p.registrationStatus} /></td>
                        <td className="py-2.5 pr-4 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              const next = p.registrationStatus === "suspended" ? "approved" : "suspended";
                              await apiPost("/api/admin/players", { id: p.id, registrationStatus: next }, "PATCH");
                              showNotice(`${p.fullName} marked ${next}.`);
                              await load();
                            }}
                            className="rounded border border-slate-200 px-2 py-0.5 text-[10px] font-semibold hover:border-amber-500 dark:border-slate-700"
                          >
                            {p.registrationStatus === "suspended" ? "Reinstate" : "Suspend"}
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 6. SEASONS, COMPETITIONS & TIE-BREAK RULES ==================== */}
      {tab === "competitions" && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-extrabold">
              Scoring &amp; Tie-Break Rules
            </h2>
            <select
              value={ruleCompId}
              onChange={(e) => {
                const cid = Number(e.target.value);
                setRuleCompId(cid);
                const c = compById.get(cid);
                if (c) {
                  setRWin(String(c.pointsWin));
                  setRDraw(String(c.pointsDraw));
                  setRLoss(String(c.pointsLoss));
                  setRQual(String(c.qualificationSpots));
                  setRRel(String(c.relegationSpots));
                  setRDeadline(String(c.lineupDeadlineMinutes));
                  setRMulti(Boolean(c.allowMultiTeamRegistration));
                }
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-950"
            >
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data.competitions ?? []).map((c: any) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div><label className="text-[10px] text-slate-500">Win Pts</label><input type="number" value={rWin} onChange={(e) => setRWin(e.target.value)} className="w-full rounded-lg border px-2 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="text-[10px] text-slate-500">Draw Pts</label><input type="number" value={rDraw} onChange={(e) => setRDraw(e.target.value)} className="w-full rounded-lg border px-2 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="text-[10px] text-slate-500">Loss Pts</label><input type="number" value={rLoss} onChange={(e) => setRLoss(e.target.value)} className="w-full rounded-lg border px-2 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="text-[10px] text-slate-500">Qual Spots</label><input type="number" value={rQual} onChange={(e) => setRQual(e.target.value)} className="w-full rounded-lg border px-2 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="text-[10px] text-slate-500">Elim Spots</label><input type="number" value={rRel} onChange={(e) => setRRel(e.target.value)} className="w-full rounded-lg border px-2 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="text-[10px] text-slate-500">Lineup Mins</label><input type="number" value={rDeadline} onChange={(e) => setRDeadline(e.target.value)} className="w-full rounded-lg border px-2 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={rMulti} onChange={(e) => setRMulti(e.target.checked)} />
              Allow player multi-team registration in same competition
            </label>
            <p className="text-[11px] text-slate-500">
              Tie-break order: {Object.values(TIE_BREAK_LABELS).join(" → ")}
            </p>
            <button
              type="button"
              onClick={async () => {
                const r = await apiPost("/api/admin/competitions", {
                  kind: "update_competition_rules",
                  competitionId: ruleCompId,
                  pointsWin: Number(rWin),
                  pointsDraw: Number(rDraw),
                  pointsLoss: Number(rLoss),
                  qualificationSpots: Number(rQual),
                  relegationSpots: Number(rRel),
                  lineupDeadlineMinutes: Number(rDeadline),
                  allowMultiTeamRegistration: rMulti,
                  tieBreakRules: ["points", "goal_difference", "goals_for", "head_to_head", "wins", "fair_play"],
                });
                if (r) {
                  showNotice("Competition rules saved & standings recalculated!");
                  await load();
                }
              }}
              className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
            >
              Save Rules &amp; Recalculate Table
            </button>
          </div>

          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const r = await apiPost("/api/admin/competitions", {
                  kind: "season",
                  name: sName,
                  startDate: sStart,
                  endDate: sEnd,
                  status: "upcoming",
                });
                if (r) {
                  showNotice(`Created season ${sName}.`);
                  setSName("");
                  await load();
                }
              }}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="font-display text-sm font-extrabold">Create New Season</h2>
              <input required placeholder="Season Name (e.g. 2026/27 Season)" value={sName} onChange={(e) => setSName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={sStart} onChange={(e) => setSStart(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
                <input type="date" value={sEnd} onChange={(e) => setSEnd(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <button type="submit" className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white dark:bg-emerald-600">
                Add Season
              </button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const r = await apiPost("/api/admin/competitions", {
                  kind: "venue",
                  name: vName,
                  code: vCode,
                  capacity: Number(vCap) || null,
                });
                if (r) {
                  showNotice(`Added venue ${vName}.`);
                  setVName("");
                  setVCode("");
                  await load();
                }
              }}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="font-display text-sm font-extrabold">Add Match Venue</h2>
              <input required placeholder="Venue Name" value={vName} onChange={(e) => setVName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Code (e.g. PITCH-D)" value={vCode} onChange={(e) => setVCode(e.target.value.toUpperCase())} className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
                <input type="number" placeholder="Capacity" value={vCap} onChange={(e) => setVCap(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <button type="submit" className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white dark:bg-emerald-600">
                Add Venue
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== 7. USERS & ROLES (SUPER ADMIN) ==================== */}
      {tab === "users" && isSuperAdmin && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await apiPost("/api/admin/users", {
                fullName: uName,
                email: uEmail,
                roleSlug: uRole,
                assignedTeamId: uRole === "coach" || uRole === "team_manager" ? Number(uTeamId) : null,
              });
              if (r) {
                setSecretBanner({
                  label: `One-Time Password for ${r.user.email} (${r.user.roleSlug})`,
                  value: r.oneTimePassword,
                });
                setUName("");
                setUEmail("");
                await load();
              }
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit dark:border-slate-800 dark:bg-slate-900 lg:col-span-4"
          >
            <h2 className="font-display text-base font-extrabold">Provision Role Account</h2>
            <p className="text-[11px] text-slate-500">
              Automatically generates a random 14-character strong one-time password. Coaches &amp; Managers are bound strictly to their assigned team.
            </p>
            <input required placeholder="Full Name" value={uName} onChange={(e) => setUName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input required type="email" placeholder="email@university.edu" value={uEmail} onChange={(e) => setUEmail(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <select value={uRole} onChange={(e) => setURole(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950">
              <option value="coach">Coach (/coach — Team Isolated)</option>
              <option value="team_manager">Team Manager (/manager — Team Isolated)</option>
              <option value="match_official">Match Official (/official)</option>
              <option value="news_editor">News Editor (/newsroom)</option>
              <option value="competition_admin">Competition Admin (/admin)</option>
              <option value="super_admin">Super Admin (/admin — Full)</option>
            </select>
            {(uRole === "coach" || uRole === "team_manager") && (
              <select required value={uTeamId} onChange={(e) => setUTeamId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(data.teams ?? []).map((t: any) => (
                  <option key={t.id} value={t.id}>Assign Team: {t.name}</option>
                ))}
              </select>
            )}
            <button type="submit" className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500">
              Create Account &amp; Generate Password
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
            <div className="border-b border-slate-200 px-5 py-3.5 font-display text-sm font-extrabold dark:border-slate-800">
              Accounts &amp; Assignments ({data.users?.length ?? 0})
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data.users ?? []).map((u: any) => (
                <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="font-bold">
                      {u.fullName}{" "}
                      <span className="font-mono text-[10px] text-emerald-600">
                        [{u.roles.join(", ")}]
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {u.email}
                      {u.coachTeamIds?.length > 0 && ` • Coach: ${teamById.get(u.coachTeamIds[0])?.shortName}`}
                      {u.managerTeamIds?.length > 0 && ` • Manager: ${teamById.get(u.managerTeamIds[0])?.shortName}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <WorkflowBadge status={u.isActive ? "active" : "suspended"} />
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await apiPost("/api/admin/users", { userId: u.id, action: "issue_reset_token" }, "PATCH");
                        if (r) {
                          setSecretBanner({
                            label: `1-Hour Reset Token for ${u.email} (use at /auth/reset-password)`,
                            value: r.resetToken,
                          });
                        }
                      }}
                      title="Issue password reset token"
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[10px] font-semibold dark:border-slate-700"
                    >
                      <KeyRound className="h-3 w-3" /> Reset Token
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiPost("/api/admin/users", { userId: u.id, action: "toggle_active", isActive: !u.isActive }, "PATCH");
                        await load();
                      }}
                      className="rounded border border-slate-200 px-2 py-1 text-[10px] font-semibold dark:border-slate-700"
                    >
                      {u.isActive ? "Disable" : "Enable"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 8. BRANDING, SETTINGS & PWA ANNOUNCEMENTS ==================== */}
      {tab === "settings" && brand && (
        <div className="grid gap-6 md:grid-cols-2">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await apiPost("/api/admin/settings", {
                kind: "branding",
                ...brand,
                lineupPublishMinutesBeforeKickoff: Number(brand.lineupPublishMinutesBeforeKickoff) || 30,
              });
              if (r) showNotice("Configurable branding & system settings saved!");
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display text-base font-extrabold">
              Configurable School, Department &amp; League Branding
            </h2>
            <p className="text-[11px] text-slate-500">
              Footer statements (&ldquo;Dedicated to the Mechatronics Department&rdquo; and &ldquo;Powered by Aurenix Technology&rdquo;) remain permanently preserved.
            </p>
            <input value={brand.competitionName} onChange={(e) => setBrand({ ...brand, competitionName: e.target.value })} placeholder="Competition Name" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <div className="grid grid-cols-2 gap-2">
              <input value={brand.shortName} onChange={(e) => setBrand({ ...brand, shortName: e.target.value })} placeholder="Short Code" className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
              <input value={brand.departmentName} onChange={(e) => setBrand({ ...brand, departmentName: e.target.value })} placeholder="Department" className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <input value={brand.institutionName} onChange={(e) => setBrand({ ...brand, institutionName: e.target.value })} placeholder="University / Institution Name" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input value={brand.tagline} onChange={(e) => setBrand({ ...brand, tagline: e.target.value })} placeholder="Tagline" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input value={brand.pwaAnnouncement || ""} onChange={(e) => setBrand({ ...brand, pwaAnnouncement: e.target.value })} placeholder="Top Global PWA Banner Announcement (leave blank to hide)" className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-xs dark:border-emerald-900 dark:bg-slate-950" />
            <ImageUploader category="team_logo" label="Upload Official Competition Crest" onUploaded={(url) => setBrand({ ...brand, logoUrl: url })} />
            <div className="space-y-2 text-xs pt-2">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(brand.showSampleBanner)} onChange={(e) => setBrand({ ...brand, showSampleBanner: e.target.checked })} />
                Display &ldquo;Demo Sample Records&rdquo; notice on public site
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(brand.officialDirectEventPublish)} onChange={(e) => setBrand({ ...brand, officialDirectEventPublish: e.target.checked })} />
                Allow Match Officials to publish events immediately (skip pending review)
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(brand.requireNewsApproval)} onChange={(e) => setBrand({ ...brand, requireNewsApproval: e.target.checked })} />
                Require Admin approval before Newsroom articles go live
              </label>
            </div>
            <button type="submit" disabled={!isSuperAdmin} className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40">
              {isSuperAdmin ? "Save Branding & Settings" : "Super Admin Only"}
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await apiPost("/api/admin/settings", {
                kind: "create_announcement",
                title: annTitle,
                body: annBody,
                severity: annSev,
                audience: annAud,
                isPwaBanner: annPwa,
                isPinned: true,
              });
              if (r) {
                showNotice("Announcement created.");
                setAnnTitle("");
                setAnnBody("");
                await load();
              }
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display text-base font-extrabold">Publish Portal / Public Announcement</h2>
            <input required placeholder="Title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <textarea rows={3} required placeholder="Message body..." value={annBody} onChange={(e) => setAnnBody(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <div className="grid grid-cols-2 gap-2 text-xs">
              <select value={annAud} onChange={(e) => setAnnAud(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                <option value="public">Public Website</option>
                <option value="coaches">Coaches Only</option>
                <option value="officials">Match Officials Only</option>
                <option value="all_portals">All Private Portals</option>
              </select>
              <select value={annSev} onChange={(e) => setAnnSev(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                <option value="info">Info</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={annPwa} onChange={(e) => setAnnPwa(e.target.checked)} />
              Flag as PWA announcement
            </label>
            <button type="submit" className="w-full rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white dark:bg-emerald-600">
              Publish Announcement
            </button>
          </form>
        </div>
      )}

      {/* ==================== 9. AUDIT LOGS ==================== */}
      {tab === "audit" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4 dark:border-slate-800">
            <h2 className="font-display text-sm font-extrabold">System Audit Trail</h2>
            <div className="flex items-center gap-2">
              <input
                type="search"
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                placeholder="Filter action, actor..."
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <a href="/api/admin/exports?type=audit" className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
                Export CSV
              </a>
            </div>
          </div>
          <div className="max-h-[540px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                  <th className="py-2.5 pl-4">Timestamp</th>
                  <th className="px-2 py-2.5">Actor</th>
                  <th className="px-2 py-2.5">Action</th>
                  <th className="px-2 py-2.5">Summary</th>
                  <th className="py-2.5 pr-4">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data.auditLogs ?? [])
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  .filter((l: any) => {
                    const q = auditFilter.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      l.action.toLowerCase().includes(q) ||
                      (l.actorEmail || "").toLowerCase().includes(q) ||
                      l.summary.toLowerCase().includes(q)
                    );
                  })
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  .map((l: any) => (
                    <tr key={l.id}>
                      <td className="py-2 pl-4 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                        {formatDateTime(l.createdAt)}
                      </td>
                      <td className="px-2 py-2 text-[11px]">{l.actorEmail || "system"}</td>
                      <td className="px-2 py-2 font-mono text-[10px] font-bold text-emerald-600">{l.action}</td>
                      <td className="px-2 py-2">{l.summary}</td>
                      <td className="py-2 pr-4 font-mono text-[10px] text-slate-400">{l.ipAddress || "—"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
