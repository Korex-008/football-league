"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  List,
  CalendarDays,
  Download,
  FileText,
  ChevronLeft,
  ChevronRight,
  BellPlus,
  BellRing,
} from "lucide-react";
import { MatchCard, type MatchCardItem } from "@/components/ui/MatchCard";
import { exportTableToPdf, downloadMatchIcs } from "@/lib/pdf-export";
import { getMatchReminders, toggleMatchReminder } from "@/lib/offline-queue";
import { formatKickoffTime, formatMatchDate } from "@/lib/utils";
import { ShareButton } from "@/components/ui/ShareAndQr";

interface FixturesClientProps {
  initialMatches: MatchCardItem[];
  competitions: Array<{ id: number; name: string; shortName: string }>;
  teams: Array<{ id: number; name: string; shortName: string }>;
  competitionName: string;
  initialStatus?: string;
}

const PAGE_SIZE = 10;

export function FixturesClient({
  initialMatches,
  competitions,
  teams,
  competitionName,
  initialStatus = "all",
}: FixturesClientProps) {
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [statusTab, setStatusTab] = useState<string>(initialStatus);
  const [compFilter, setCompFilter] = useState<string>("all");
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [reminderIds, setReminderIds] = useState<number[]>(() =>
    typeof window !== "undefined" ? getMatchReminders().map((r) => r.matchId) : []
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialMatches
      .filter((m) => {
        if (statusTab === "live" && !(m.status === "live" || m.status === "half_time")) return false;
        if (statusTab === "upcoming" && !(m.status === "scheduled" || m.status === "postponed")) return false;
        if (statusTab === "results" && m.status !== "full_time") return false;
        if (compFilter !== "all" && String((m as MatchCardItem & { competitionId?: number }).competitionId) !== compFilter) return false;
        if (
          teamFilter !== "all" &&
          String(m.homeTeam.id) !== teamFilter &&
          String(m.awayTeam.id) !== teamFilter
        )
          return false;
        if (stageFilter !== "all" && (m as MatchCardItem & { stage?: string }).stage !== stageFilter) return false;
        if (dateFilter && m.kickoffAt.slice(0, 10) !== dateFilter) return false;
        if (q) {
          const hay = `${m.homeTeam.name} ${m.awayTeam.name} ${m.venueName} ${m.matchdayName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        statusTab === "results"
          ? b.kickoffAt.localeCompare(a.kickoffAt)
          : a.kickoffAt.localeCompare(b.kickoffAt)
      );
  }, [initialMatches, statusTab, compFilter, teamFilter, stageFilter, dateFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Group by YYYY-MM-DD for calendar view
  const groupedByDate = useMemo(() => {
    const map = new Map<string, MatchCardItem[]>();
    for (const m of filtered) {
      const key = m.kickoffAt.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(m);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const handleExportPdf = () => {
    exportTableToPdf({
      title: "Official Fixtures & Results Schedule",
      subtitle: `${filtered.length} matches`,
      competitionName,
      fileName: "ufl-fixtures-results.pdf",
      orientation: "landscape",
      headers: ["Round", "Date", "Kickoff", "Status", "Home Team", "Score", "Away Team", "Venue"],
      rows: filtered.map((m) => [
        m.matchdayName,
        formatMatchDate(m.kickoffAt),
        formatKickoffTime(m.kickoffAt),
        m.status.toUpperCase(),
        m.homeTeam.name,
        m.status === "scheduled" || m.status === "postponed" ? "vs" : `${m.homeScore} - ${m.awayScore}`,
        m.awayTeam.name,
        m.venueName,
      ]),
    });
  };

  const handleToggleReminder = (m: MatchCardItem) => {
    const res = toggleMatchReminder({
      matchId: m.id,
      label: `${m.homeTeam.shortName} vs ${m.awayTeam.shortName}`,
      kickoffAt: m.kickoffAt,
      venue: m.venueName,
    });
    setReminderIds(res.all.map((r) => r.matchId));
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status tabs */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="tablist">
            {[
              { id: "all", label: "All" },
              { id: "live", label: "Live" },
              { id: "upcoming", label: "Upcoming" },
              { id: "results", label: "Results" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={statusTab === t.id}
                onClick={() => {
                  setStatusTab(t.id);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  statusTab === t.id
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-emerald-400"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* List vs Calendar toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                  viewMode === "list"
                    ? "bg-slate-900 text-white dark:bg-emerald-600"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                  viewMode === "calendar"
                    ? "bg-slate-900 text-white dark:bg-emerald-600"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" /> Calendar
              </button>
            </div>

            <a
              href={`/api/public/exports?type=fixtures${compFilter !== "all" ? `&competitionId=${compFilter}` : ""}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" /> CSV
            </a>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <FileText className="h-3.5 w-3.5 text-emerald-600" /> PDF
            </button>
            <ShareButton title="Fixtures & Results" path="/fixtures" />
          </div>
        </div>

        {/* Multi-filter inputs */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search team, venue, round..."
              aria-label="Search fixtures"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <select
            value={compFilter}
            onChange={(e) => {
              setCompFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by competition"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="all">All Competitions</option>
            {competitions.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={teamFilter}
            onChange={(e) => {
              setTeamFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by team"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="all">All Teams</option>
            {teams.map((t) => (
              <option key={t.id} value={String(t.id)}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={stageFilter}
            onChange={(e) => {
              setStageFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by stage"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="all">All Stages</option>
            <option value="regular">Regular League</option>
            <option value="group">Group Stage</option>
            <option value="quarter_final">Quarter-Finals</option>
            <option value="semi_final">Semi-Finals</option>
            <option value="final">Final</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by date"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>
          Showing <strong className="text-slate-900 dark:text-white">{filtered.length}</strong>{" "}
          match{filtered.length === 1 ? "" : "es"}
        </span>
        {(search || compFilter !== "all" || teamFilter !== "all" || stageFilter !== "all" || dateFilter) && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCompFilter("all");
              setTeamFilter("all");
              setStageFilter("all");
              setDateFilter("");
              setPage(1);
            }}
            className="font-semibold text-emerald-600 hover:underline"
          >
            Reset filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="font-display text-base font-bold text-slate-900 dark:text-white">
            No matching fixtures found
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Adjust your filter criteria or switch tabs to browse all scheduled matches and results.
          </p>
        </div>
      ) : viewMode === "list" ? (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {paged.map((m) => {
              const saved = reminderIds.includes(m.id);
              return (
                <div key={m.id} className="space-y-1.5">
                  <MatchCard match={m} />
                  {m.status === "scheduled" && (
                    <div className="flex items-center justify-end gap-2 px-1">
                      <button
                        type="button"
                        onClick={() => handleToggleReminder(m)}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                          saved
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        {saved ? <BellRing className="h-3 w-3" /> : <BellPlus className="h-3 w-3" />}
                        {saved ? "Reminder saved" : "Remind me"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadMatchIcs({
                            id: m.id,
                            homeTeam: m.homeTeam.name,
                            awayTeam: m.awayTeam.name,
                            kickoffAt: m.kickoffAt,
                            venue: m.venueName,
                            competition: m.competitionName ?? competitionName,
                          })
                        }
                        className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        + .ics Calendar
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                Page {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </>
      ) : (
        /* Calendar Date-Grouped Schedule View */
        <div className="space-y-6">
          {groupedByDate.map(([dateKey, dayMatches]) => (
            <div
              key={dateKey}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-950/60">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {formatMatchDate(`${dateKey}T12:00:00Z`)}
                </h3>
                <span className="font-mono text-[11px] text-slate-500">
                  {dayMatches.length} fixture{dayMatches.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {dayMatches.map((m) => (
                  <Link
                    key={m.id}
                    href={`/matches/${m.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs transition hover:bg-emerald-50/40 dark:hover:bg-slate-800/50"
                  >
                    <span className="font-mono font-semibold text-slate-500 w-14">
                      {formatKickoffTime(m.kickoffAt)}
                    </span>
                    <div className="flex flex-1 items-center justify-center gap-3 min-w-[200px]">
                      <span className="flex-1 text-right font-semibold text-slate-900 dark:text-white">
                        {m.homeTeam.name.replace(" (Sample)", "")}
                      </span>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono font-bold dark:bg-slate-800">
                        {m.status === "scheduled" || m.status === "postponed"
                          ? "vs"
                          : `${m.homeScore} - ${m.awayScore}`}
                      </span>
                      <span className="flex-1 text-left font-semibold text-slate-900 dark:text-white">
                        {m.awayTeam.name.replace(" (Sample)", "")}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 hidden sm:inline">
                      {m.venueName.replace(" (Sample)", "")}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
