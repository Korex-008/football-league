"use client";

import React, { useRef, useEffect, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  Calendar,
  Users,
  Radio,
  Award,
  FileText,
  ArrowRightLeft,
  BellPlus,
  BellRing,
  PlayCircle,
  ShieldCheck,
  Clock,
  RefreshCw,
} from "lucide-react";
import { usePwa } from "@/components/pwa/PwaProvider";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { MatchStatusBadge, SamplePill } from "@/components/ui/StatusBadge";
import { CinematicPitch } from "@/components/ui/CinematicPitch";
import { GoalFlash } from "@/components/motion/GoalFlash";
import { ShareButton } from "@/components/ui/ShareAndQr";
import { EVENT_TYPE_LABELS } from "@/lib/constants";
import { formatKickoffTime, formatMatchDate } from "@/lib/utils";
import {
  enqueueSupporterAction,
  getMatchReminders,
  getSupporterFingerprint,
  toggleMatchReminder,
} from "@/lib/offline-queue";
import { downloadMatchIcs, exportTableToPdf } from "@/lib/pdf-export";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function MatchCentreClient({ initialData, brandingName }: { initialData: any; brandingName: string }) {
  const { isOnline, lowData } = usePwa();
  const [data, setData] = useState(initialData);
  const [tab, setTab] = useState<"timeline" | "lineups" | "stats" | "report" | "fans">("timeline");
  const [feedMode, setFeedMode] = useState<"idle" | "sse" | "polling">("idle");
  const [voteNotice, setVoteNotice] = useState<string | null>(null);
  const [myPrediction, setMyPrediction] = useState<string | null>(null);
  const [myMotm, setMyMotm] = useState<string | null>(null);
  const [reminderSaved, setReminderSaved] = useState(false);

  const isLive = data.status === "live" || data.status === "half_time";

  // Latest goal scorer for the goal flash, and a pulse for events that arrive while watching
  const goalEvents: Array<{ id: number; player?: { fullName?: string } | null }> = (data.events ?? []).filter(
    (e: { eventType: string }) => ["goal", "penalty_goal", "own_goal"].includes(e.eventType)
  );
  const lastScorer = goalEvents.length > 0 ? goalEvents[goalEvents.length - 1].player?.fullName ?? null : null;
  const seenEventIds = useRef<Set<number> | null>(null);
  const [freshEventIds, setFreshEventIds] = useState<number[]>([]);

  useEffect(() => {
    const ids: number[] = (data.events ?? []).map((e: { id: number }) => e.id);
    if (seenEventIds.current === null) {
      seenEventIds.current = new Set(ids);
      return;
    }
    const added = ids.filter((id) => !seenEventIds.current!.has(id));
    if (added.length === 0) return;
    added.forEach((id) => seenEventIds.current!.add(id));
    setFreshEventIds(added);
    const t = setTimeout(() => setFreshEventIds([]), 3500);
    return () => clearTimeout(t);
  }, [data.events]);

  useEffect(() => {
    setReminderSaved(getMatchReminders().some((r) => r.matchId === data.id));
  }, [data.id]);

  // Reliable server-driven SSE with polite polling fallback when live (paused in Low-Data Mode or hidden tab)
  useEffect(() => {
    if (!isLive || lowData || !isOnline) {
      setFeedMode("idle");
      return;
    }

    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let es: EventSource | null = null;

    const startPolling = () => {
      if (pollTimer) return;
      setFeedMode("polling");
      pollTimer = setInterval(async () => {
        if (document.hidden || !navigator.onLine) return;
        try {
          const res = await fetch(`/api/public/matches/${data.id}`);
          if (res.ok) {
            const fresh = await res.json();
            setData(fresh);
          }
        } catch {
          // keep cached state
        }
      }, 15_000);
    };

    if (typeof EventSource !== "undefined") {
      es = new EventSource(`/api/matches/${data.id}/stream`);
      es.onopen = () => setFeedMode("sse");
      es.addEventListener("match_update", (ev) => {
        try {
          const patch = JSON.parse((ev as MessageEvent).data);
          setData((prev: typeof initialData) => ({
            ...prev,
            status: patch.status ?? prev.status,
            minute: patch.minute ?? prev.minute,
            homeScore: patch.homeScore ?? prev.homeScore,
            awayScore: patch.awayScore ?? prev.awayScore,
            homeHalftimeScore: patch.homeHalftimeScore ?? prev.homeHalftimeScore,
            awayHalftimeScore: patch.awayHalftimeScore ?? prev.awayHalftimeScore,
            events: patch.events ?? prev.events,
            statistics: patch.statistics ?? prev.statistics,
            predictions: patch.predictions ?? prev.predictions,
            motmVotes: patch.motmVotes ?? prev.motmVotes,
            motmPlayer: patch.motmPlayer ?? prev.motmPlayer,
          }));
        } catch {
          // ignore
        }
      });
      es.onerror = () => {
        es?.close();
        startPolling();
      };
    } else {
      startPolling();
    }

    return () => {
      es?.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [data.id, isLive, lowData, isOnline]);

  const manualRefresh = async () => {
    if (!navigator.onLine) return;
    const res = await fetch(`/api/public/matches/${data.id}`);
    if (res.ok) setData(await res.json());
  };

  const castSupporterVote = async (type: "prediction" | "motm_vote", targetKey: string) => {
    const fingerprint = getSupporterFingerprint();
    if (type === "prediction") setMyPrediction(targetKey);
    if (type === "motm_vote") setMyMotm(targetKey);

    if (!navigator.onLine) {
      enqueueSupporterAction({ type, matchId: data.id, targetKey, voterFingerprint: fingerprint });
      setVoteNotice(
        "Offline mode: your safe supporter vote has been queued and will sync automatically when you reconnect."
      );
      return;
    }

    try {
      const res = await fetch("/api/public/supporters/interact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, matchId: data.id, targetKey, voterFingerprint: fingerprint }),
      });
      if (res.ok) {
        const result = await res.json();
        setData((prev: typeof initialData) => ({
          ...prev,
          predictions: result.predictions ?? prev.predictions,
          motmVotes: result.motmVotes ?? prev.motmVotes,
        }));
        setVoteNotice(type === "prediction" ? "Prediction recorded!" : "Player of the Match vote saved!");
      } else {
        const err = await res.json().catch(() => ({}));
        setVoteNotice(err.error || "Could not submit vote.");
      }
    } catch {
      enqueueSupporterAction({ type, matchId: data.id, targetKey, voterFingerprint: fingerprint });
      setVoteNotice("Connection interrupted — vote queued safely for auto-sync.");
    }
  };

  const exportMatchPdf = () => {
    exportTableToPdf({
      title: `${data.homeTeam.name} ${data.homeScore} - ${data.awayScore} ${data.awayTeam.name}`,
      subtitle: `${formatMatchDate(data.kickoffAt)} • ${data.status.toUpperCase()}`,
      competitionName: data.competition?.name ?? brandingName,
      fileName: `ufl-match-${data.id}-report.pdf`,
      headers: ["Min", "Team", "Event", "Player", "Details"],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rows: (data.events || []).map((e: any) => [
        `${e.minute}${e.addedTime ? `+${e.addedTime}` : ""}'`,
        e.teamId === data.homeTeam.id ? data.homeTeam.shortName : data.awayTeam.shortName,
        EVENT_TYPE_LABELS[e.eventType] ?? e.eventType,
        e.player?.fullName ?? "—",
        e.relatedPlayer
          ? `${e.eventType === "substitution" ? "Off: " : "Assist: "}${e.relatedPlayer.fullName}`
          : e.description || "",
      ]),
      footnote: `Venue: ${data.venue?.name ?? "TBD"} | Referee: ${data.refereeName ?? "TBD"} | MOTM: ${data.motmPlayer?.fullName ?? "TBD"}`,
    });
  };

  const totalPreds = (data.predictions?.home ?? 0) + (data.predictions?.draw ?? 0) + (data.predictions?.away ?? 0);
  const predPct = (n: number) => (totalPreds > 0 ? Math.round((n / totalPreds) * 100) : 0);

  const statPairs = data.statistics
    ? [
        { label: "Possession %", h: data.statistics.homePossession, a: data.statistics.awayPossession, suffix: "%" },
        { label: "Total Shots", h: data.statistics.homeShots, a: data.statistics.awayShots },
        { label: "Shots on Target", h: data.statistics.homeShotsOnTarget, a: data.statistics.awayShotsOnTarget },
        { label: "Corners", h: data.statistics.homeCorners, a: data.statistics.awayCorners },
        { label: "Fouls Committed", h: data.statistics.homeFouls, a: data.statistics.awayFouls },
        { label: "Offsides", h: data.statistics.homeOffsides, a: data.statistics.awayOffsides },
        { label: "Goalkeeper Saves", h: data.statistics.homeSaves, a: data.statistics.awaySaves },
        { label: "Total Passes", h: data.statistics.homePasses, a: data.statistics.awayPasses },
      ]
    : [];

  return (
    <div>
      <GoalFlash
        homeScore={data.homeScore ?? 0}
        awayScore={data.awayScore ?? 0}
        homeName={data.homeTeam.name}
        awayName={data.awayTeam.name}
        homeColor={data.homeTeam.primaryColor}
        awayColor={data.awayTeam.primaryColor}
        scorer={lastScorer}
        enabled={isLive}
      />
      {/* Broadcast Scoreboard Header */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(120deg, ${data.homeTeam.primaryColor}26 0%, #0B1120 45%, #0B1120 55%, ${data.awayTeam.primaryColor}26 100%)`,
          }}
        />
        <div className="relative mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/fixtures" className="text-emerald-400 hover:underline">
                ← Fixtures
              </Link>
              <span className="text-slate-600">/</span>
              <span>{data.competition?.name ?? "Competition"}</span>
              {data.matchday && (
                <>
                  <span className="text-slate-600">•</span>
                  <span className="font-semibold text-white">{data.matchday.name}</span>
                </>
              )}
              {data.isSample && <SamplePill className="bg-slate-800 text-slate-300" />}
            </div>
            <div className="flex items-center gap-2">
              {feedMode !== "idle" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300 ring-1 ring-emerald-500/30">
                  <Radio className="h-3 w-3" /> {feedMode === "sse" ? "LIVE SSE" : "AUTO-POLL"}
                </span>
              )}
              <MatchStatusBadge status={data.status} minute={data.minute} />
            </div>
          </div>

          <div className="my-8 grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-8">
            <Link
              href={`/teams/${data.homeTeam.slug}`}
              className="group flex flex-col items-center text-center"
            >
              <TeamBadge
                name={data.homeTeam.name}
                shortName={data.homeTeam.shortName}
                logoUrl={data.homeTeam.logoUrl}
                primaryColor={data.homeTeam.primaryColor}
                secondaryColor={data.homeTeam.secondaryColor}
                size="xl"
                className="transition-transform group-hover:scale-105"
              />
              <h1 className="mt-3 font-display text-xl font-extrabold uppercase text-white group-hover:text-amber-200 sm:text-3xl">
                {data.homeTeam.name.replace(" (Sample)", "")}
              </h1>
              {data.homeLineup && (
                <span className="mt-1 font-mono text-[11px] text-slate-400">
                  {data.homeLineup.formation}
                </span>
              )}
            </Link>

            <div className="flex flex-col items-center">
              {data.status === "scheduled" || data.status === "postponed" ? (
                <div className="rounded-2xl border border-slate-700 bg-slate-900/90 px-6 py-4 text-center">
                  <p className="font-mono text-2xl font-extrabold sm:text-4xl tabular-nums">
                    {formatKickoffTime(data.kickoffAt)}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-widest text-emerald-400">
                    Kickoff (Local)
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-700/90 bg-slate-950/80 px-6 py-4 text-center shadow-2xl">
                  <p className="score-numeral text-7xl sm:text-9xl">
                    <span key={`h${data.homeScore}`} className="inline-block animate-pop">{data.homeScore}</span>
                    <span className="mx-2 text-slate-600 sm:mx-4">:</span>
                    <span key={`a${data.awayScore}`} className="inline-block animate-pop">{data.awayScore}</span>
                  </p>
                  {data.homeHalftimeScore != null && data.awayHalftimeScore != null && (
                    <p className="mt-1 font-mono text-[11px] text-slate-400">
                      HT {data.homeHalftimeScore} - {data.awayHalftimeScore}
                    </p>
                  )}
                  {data.homePenaltyScore != null && data.awayPenaltyScore != null && (
                    <p className="mt-0.5 font-mono text-[11px] font-semibold text-amber-300">
                      Pens {data.homePenaltyScore} - {data.awayPenaltyScore}
                    </p>
                  )}
                </div>
              )}
            </div>

            <Link
              href={`/teams/${data.awayTeam.slug}`}
              className="group flex flex-col items-center text-center"
            >
              <TeamBadge
                name={data.awayTeam.name}
                shortName={data.awayTeam.shortName}
                logoUrl={data.awayTeam.logoUrl}
                primaryColor={data.awayTeam.primaryColor}
                secondaryColor={data.awayTeam.secondaryColor}
                size="xl"
                className="transition-transform group-hover:scale-105"
              />
              <h2 className="mt-3 font-display text-xl font-extrabold uppercase text-white group-hover:text-amber-200 sm:text-3xl">
                {data.awayTeam.name.replace(" (Sample)", "")}
              </h2>
              {data.awayLineup && (
                <span className="mt-1 font-mono text-[11px] text-slate-400">
                  {data.awayLineup.formation}
                </span>
              )}
            </Link>
          </div>

          {isLive && (
            <div className="mx-auto mb-6 max-w-md">
              <div className="mb-1.5 flex items-center justify-between text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-semibold text-rose-400">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
                  </span>
                  {data.status === "half_time" ? "Half-time" : "Live"}
                </span>
                <span className="font-semibold tabular-nums">{data.minute ?? 0}&apos;</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="minute-bar h-full rounded-full bg-gradient-to-r from-amber-300 to-rose-500"
                  style={{ width: `${Math.min(100, Math.round(((data.minute ?? 0) / 90) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {/* Goal scorer summary strip */}
          {data.events?.some((e: { eventType: string }) =>
            ["goal", "penalty_goal", "own_goal"].includes(e.eventType)
          ) && (
            <div className="mb-6 grid grid-cols-2 gap-4 border-t border-slate-800/80 pt-4 text-xs text-slate-300">
              <div className="space-y-1 text-right">
                {data.events
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  .filter((e: any) =>
                    (e.teamId === data.homeTeam.id && ["goal", "penalty_goal"].includes(e.eventType)) ||
                    (e.teamId === data.awayTeam.id && e.eventType === "own_goal")
                  )
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  .map((e: any) => (
                    <p key={e.id}>
                      {e.player?.fullName ?? "Goal"}{" "}
                      <span className="font-mono text-emerald-400">
                        {e.minute}&apos;{e.eventType === "penalty_goal" ? " (P)" : e.eventType === "own_goal" ? " (OG)" : ""}
                      </span>
                    </p>
                  ))}
              </div>
              <div className="space-y-1 text-left">
                {data.events
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  .filter((e: any) =>
                    (e.teamId === data.awayTeam.id && ["goal", "penalty_goal"].includes(e.eventType)) ||
                    (e.teamId === data.homeTeam.id && e.eventType === "own_goal")
                  )
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  .map((e: any) => (
                    <p key={e.id}>
                      <span className="font-mono text-emerald-400">
                        {e.minute}&apos;{e.eventType === "penalty_goal" ? " (P)" : e.eventType === "own_goal" ? " (OG)" : ""}
                      </span>{" "}
                      {e.player?.fullName ?? "Goal"}
                    </p>
                  ))}
              </div>
            </div>
          )}

          {/* Meta bar */}
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-slate-800 pt-4 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-emerald-400" />
              {formatMatchDate(data.kickoffAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-emerald-400" />
              {formatKickoffTime(data.kickoffAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-emerald-400" />
              {data.venue?.name ?? "Main Pitch (TBD)"}
            </span>
            {data.refereeName && (
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                {data.refereeName}
              </span>
            )}
            {data.attendance != null && (
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-emerald-400" />
                {data.attendance.toLocaleString()} attendance
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Action Bar + Tab Nav */}
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900" role="tablist">
            {[
              { id: "timeline", label: `Timeline (${data.events?.length ?? 0})` },
              { id: "lineups", label: "Lineups & Pitch" },
              { id: "stats", label: "Match Stats" },
              { id: "report", label: "Report & Officials" },
              { id: "fans", label: "Fan Poll & MOTM" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? "bg-slate-950 text-white dark:bg-emerald-600"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => void manualRefresh()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              title="Refresh match data"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            {data.status === "scheduled" && (
              <button
                type="button"
                onClick={() => {
                  const res = toggleMatchReminder({
                    matchId: data.id,
                    label: `${data.homeTeam.shortName} vs ${data.awayTeam.shortName}`,
                    kickoffAt: data.kickoffAt,
                    venue: data.venue?.name ?? "TBD",
                  });
                  setReminderSaved(res.saved);
                  downloadMatchIcs({
                    id: data.id,
                    homeTeam: data.homeTeam.name,
                    awayTeam: data.awayTeam.name,
                    kickoffAt: data.kickoffAt,
                    venue: data.venue?.name ?? "TBD",
                    competition: data.competition?.name ?? brandingName,
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {reminderSaved ? <BellRing className="h-3.5 w-3.5 text-emerald-600" /> : <BellPlus className="h-3.5 w-3.5" />}
                {reminderSaved ? "Saved" : "Reminder"}
              </button>
            )}
            <button
              type="button"
              onClick={exportMatchPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <FileText className="h-3.5 w-3.5 text-emerald-600" /> PDF Sheet
            </button>
            <a
              href={`/compare?a=${data.homeTeam.slug}&b=${data.awayTeam.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-300/40 dark:bg-amber-300/10 dark:text-amber-200"
            >
              Head to head
            </a>
            <ShareButton
              title={`${data.homeTeam.shortName} vs ${data.awayTeam.shortName}`}
              path={`/matches/${data.id}`}
            />
          </div>
        </div>

        {/* Official Man of the Match highlight */}
        {data.motmPlayer && (
          <div className="mb-6 flex items-center justify-between rounded-2xl border border-amber-300/60 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-950/20">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Official Man of the Match
                </p>
                <Link
                  href={`/players/${data.motmPlayer.publicId}`}
                  className="font-display text-sm font-extrabold text-slate-900 hover:underline dark:text-white"
                >
                  {data.motmPlayer.fullName} ({data.motmPlayer.primaryPosition})
                </Link>
              </div>
            </div>
            <span className="font-mono text-xs text-slate-500">{data.motmPlayer.publicId}</span>
          </div>
        )}

        {/* TAB 1: MATCH TIMELINE */}
        {tab === "timeline" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-5">
              Official Match Timeline
            </h3>
            {(!data.events || data.events.length === 0) ? (
              <p className="py-10 text-center text-xs text-slate-500">
                No verified match events recorded yet. Approved goals, assists, cards, and substitutions appear here automatically.
              </p>
            ) : (
              <ol className="relative space-y-4 before:absolute before:left-1/2 before:top-2 before:bottom-2 before:hidden before:w-px before:-translate-x-1/2 before:bg-slate-200 dark:before:bg-slate-800 sm:before:block">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {data.events.map((ev: any, evIdx: number) => {
                  const isHome = ev.teamId === data.homeTeam.id;
                  const badgeColor =
                    ev.eventType === "goal" || ev.eventType === "penalty_goal"
                      ? "bg-emerald-600 text-white"
                      : ev.eventType === "own_goal" || ev.eventType === "red_card" || ev.eventType === "second_yellow"
                      ? "bg-rose-600 text-white"
                      : ev.eventType === "yellow_card"
                      ? "bg-amber-400 text-slate-950"
                      : "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-white";

                  return (
                    <li
                      key={ev.id}
                      className={`animate-rise grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr] ${
                        freshEventIds.includes(ev.id) ? "event-fresh" : ""
                      }`}
                      style={{ animationDelay: `${Math.min(evIdx, 10) * 70}ms` }}
                    >
                      <div className={isHome ? "sm:text-right" : "hidden sm:block"}>
                        {isHome && (
                          <div className="inline-block rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                            <p className="font-bold text-slate-900 dark:text-white">
                              {EVENT_TYPE_LABELS[ev.eventType] ?? ev.eventType}
                              {ev.player ? ` — ${ev.player.fullName}` : ""}
                            </p>
                            {ev.relatedPlayer && (
                              <p className="text-[11px] text-slate-500 flex items-center gap-1 sm:justify-end">
                                {ev.eventType === "substitution" && <ArrowRightLeft className="h-3 w-3" />}
                                {ev.eventType === "substitution" ? "Replaced: " : "Assist: "}
                                {ev.relatedPlayer.fullName}
                              </p>
                            )}
                            {ev.description && (
                              <p className="mt-0.5 text-[11px] text-slate-500">{ev.description}</p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 sm:justify-center">
                        <span
                          className={`inline-flex h-8 min-w-[44px] items-center justify-center rounded-full px-2 font-mono text-xs font-extrabold shadow-xs ${badgeColor}`}
                        >
                          {ev.minute}
                          {ev.addedTime > 0 ? `+${ev.addedTime}` : ""}&apos;
                        </span>
                        {!isHome && (
                          <span className="text-xs font-bold text-slate-700 sm:hidden dark:text-slate-200">
                            {data.awayTeam.shortName}
                          </span>
                        )}
                      </div>

                      <div className={!isHome ? "sm:text-left" : "hidden sm:block"}>
                        {!isHome && (
                          <div className="inline-block rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                            <p className="font-bold text-slate-900 dark:text-white">
                              {EVENT_TYPE_LABELS[ev.eventType] ?? ev.eventType}
                              {ev.player ? ` — ${ev.player.fullName}` : ""}
                            </p>
                            {ev.relatedPlayer && (
                              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                                {ev.eventType === "substitution" && <ArrowRightLeft className="h-3 w-3" />}
                                {ev.eventType === "substitution" ? "Replaced: " : "Assist: "}
                                {ev.relatedPlayer.fullName}
                              </p>
                            )}
                            {ev.description && (
                              <p className="mt-0.5 text-[11px] text-slate-500">{ev.description}</p>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}

        {/* TAB 2: APPROVED LINEUPS & INTERACTIVE PITCH VIEW */}
        {tab === "lineups" && (
          <div className="space-y-6">
            {!data.homeLineup && !data.awayLineup ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
                Official starting lineups will be published once submitted by team coaches and approved by competition administrators.
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                {[
                  { team: data.homeTeam, lineup: data.homeLineup, side: "Home" },
                  { team: data.awayTeam, lineup: data.awayLineup, side: "Away" },
                ].map(({ team, lineup, side }) => (
                  <div
                    key={team.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    {lineup ? (
                      <>
                        <CinematicPitch
                          nodes={lineup.starters}
                          teamName={team.name.replace(" (Sample)", "")}
                          formation={lineup.formation}
                          primaryColor={team.primaryColor}
                        />
                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                          <div>
                            <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Starting XI
                            </h4>
                            <ul className="space-y-1.5 text-xs">
                              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                              {lineup.starters.map((p: any) => (
                                <li key={p.id} className="flex items-center justify-between gap-2">
                                  <Link
                                    href={`/players/${p.publicId}`}
                                    className="truncate font-medium text-slate-900 hover:text-emerald-600 dark:text-slate-100"
                                  >
                                    <span className="inline-block w-6 font-mono font-bold text-slate-400">
                                      {p.jerseyNumber}
                                    </span>
                                    {p.fullName}
                                    {p.isCaptain && (
                                      <span className="ml-1 rounded bg-amber-400 px-1 font-mono text-[9px] font-black text-slate-950">
                                        C
                                      </span>
                                    )}
                                  </Link>
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {p.positionLabel}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Substitutes ({lineup.substitutes.length})
                            </h4>
                            <ul className="space-y-1.5 text-xs">
                              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                              {lineup.substitutes.map((p: any) => (
                                <li key={p.id} className="flex items-center justify-between gap-2">
                                  <Link
                                    href={`/players/${p.publicId}`}
                                    className="truncate text-slate-600 hover:text-emerald-600 dark:text-slate-300"
                                  >
                                    <span className="inline-block w-6 font-mono text-slate-400">
                                      {p.jerseyNumber}
                                    </span>
                                    {p.fullName}
                                  </Link>
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {p.positionLabel}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </>
                    ) : (
                      <p className="py-12 text-center text-xs text-slate-500">
                        {team.name} approved lineup pending publication.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MATCH STATISTICS */}
        {tab === "stats" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-6 flex items-center justify-between text-sm font-bold">
              <span>{data.homeTeam.shortName}</span>
              <span className="text-xs uppercase tracking-wider text-slate-400">Team Comparison</span>
              <span>{data.awayTeam.shortName}</span>
            </div>
            {statPairs.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Match statistics will appear once logged by match officials or administrators.
              </p>
            ) : (
              <div className="space-y-4">
                {statPairs.map((s) => {
                  const total = Math.max(1, s.h + s.a);
                  const hPct = Math.round((s.h / total) * 100);
                  return (
                    <div key={s.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {s.h}
                          {s.suffix ?? ""}
                        </span>
                        <span className="font-medium text-slate-500 dark:text-slate-400">{s.label}</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {s.a}
                          {s.suffix ?? ""}
                        </span>
                      </div>
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full transition-all"
                          style={{ width: `${hPct}%`, backgroundColor: data.homeTeam.primaryColor }}
                        />
                        <div
                          className="h-full flex-1 transition-all"
                          style={{ backgroundColor: data.awayTeam.primaryColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: MATCH REPORT, HIGHLIGHTS & OFFICIALS */}
        {tab === "report" && (
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-5 md:col-span-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Official Match Report
                </h3>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {data.reportSummary || "No official match report has been published yet."}
                </p>
                {data.highlightUrl && (
                  <a
                    href={data.highlightUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <PlayCircle className="h-4 w-4" /> Watch Approved Highlights (No Autoplay)
                  </a>
                )}
              </div>

              {data.relatedNews?.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
                    Related Coverage
                  </h3>
                  <div className="space-y-2">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {data.relatedNews.map((n: any) => (
                      <Link
                        key={n.id}
                        href={`/news/${n.slug}`}
                        className="block rounded-xl border border-slate-100 p-3 text-xs font-semibold hover:border-emerald-500/50 dark:border-slate-800"
                      >
                        <span className="uppercase text-[10px] text-emerald-600 mr-2">{n.category}</span>
                        {n.title}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 h-fit">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Match Officials
              </h3>
              {data.officials?.length > 0 ? (
                <ul className="mt-3 space-y-2.5 text-xs">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {data.officials.map((o: any) => (
                    <li
                      key={o.id}
                      className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800"
                    >
                      <span className="capitalize text-slate-500">{o.role.replace("_", " ")}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{o.officialName}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  {data.refereeName || "Match officials to be confirmed."}
                </p>
              )}
              {data.weatherNote && (
                <p className="mt-4 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                  Conditions: {data.weatherNote}
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: SUPPORTER POLLS (NON-BETTING) & MOTM VOTING */}
        {tab === "fans" && (
          <div className="space-y-6">
            {voteNotice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
                {voteNotice}
              </div>
            )}

            <div className="grid gap-6 md:grid-cols-2">
              {/* Non-betting Match Outcome Prediction Poll */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Supporter Match Prediction
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Just for fun — strictly non-betting fan poll ({totalPreds} total vote
                  {totalPreds === 1 ? "" : "s"}). Safe offline queueing supported!
                </p>
                <div className="mt-4 space-y-2.5">
                  {[
                    { key: "home", label: `${data.homeTeam.shortName} Win`, count: data.predictions?.home ?? 0 },
                    { key: "draw", label: "Draw", count: data.predictions?.draw ?? 0 },
                    { key: "away", label: `${data.awayTeam.shortName} Win`, count: data.predictions?.away ?? 0 },
                  ].map((opt) => {
                    const pct = predPct(opt.count);
                    const picked = myPrediction === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => void castSupporterVote("prediction", opt.key)}
                        className={`relative w-full overflow-hidden rounded-xl border p-3 text-left text-xs font-semibold transition ${
                          picked
                            ? "border-emerald-500 ring-2 ring-emerald-500/20"
                            : "border-slate-200 hover:border-emerald-400 dark:border-slate-700"
                        }`}
                      >
                        <div
                          className="pointer-events-none absolute inset-y-0 left-0 bg-emerald-500/15 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center justify-between">
                          <span>{opt.label}</span>
                          <span className="font-mono font-bold">
                            {pct}% ({opt.count})
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Player of the Match Voting */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Player of the Match Vote
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Vote for the standout performer in this fixture. One vote per device (changeable).
                </p>
                <div className="mt-4 max-h-72 space-y-1.5 overflow-y-auto pr-1 scrollbar-thin">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(data.motmCandidates || []).slice(0, 22).map((c: any) => {
                    const votes = data.motmVotes?.[String(c.playerId)] ?? 0;
                    const picked = myMotm === String(c.playerId);
                    return (
                      <button
                        key={c.playerId}
                        type="button"
                        onClick={() => void castSupporterVote("motm_vote", String(c.playerId))}
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                          picked
                            ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30"
                            : "border-slate-100 hover:border-emerald-400 dark:border-slate-800"
                        }`}
                      >
                        <span className="truncate">
                          <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold dark:bg-slate-800">
                            {c.teamShortName} #{c.jerseyNumber}
                          </span>
                          <strong className="text-slate-900 dark:text-white">{c.fullName}</strong>
                        </span>
                        <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          {votes} vote{votes === 1 ? "" : "s"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
