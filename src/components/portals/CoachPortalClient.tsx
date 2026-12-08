"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Users,
  ClipboardList,
  UserPlus,
  BarChart3,
  History,
  Save,
  Send,
  AlertTriangle,
  Lock,
  CheckCircle2,
  Wand2,
  ShieldAlert,
} from "lucide-react";
import { FootballPitch, type PitchNode } from "@/components/ui/FootballPitch";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { WorkflowBadge, FormPills } from "@/components/ui/StatusBadge";
import { ImageUploader } from "@/components/ui/ImageUploader";
import { TeamProfileEditor, PlayerPhotoCell } from "@/components/portals/StaffTeamTools";
import { FORMATION_NAMES, getFormationSlots } from "@/lib/formations";
import { formatDateTime } from "@/lib/utils";

interface SquadMember {
  playerId: number;
  publicId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  primaryPosition: string;
  preferredFoot: string | null;
  heightCm: number | null;
  photoUrl: string | null;
  registrationStatus: string;
  jerseyNumber: number;
  squadRole: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function CoachPortalClient() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tab, setTab] = useState<"lineup" | "history" | "squad" | "requests" | "stats" | "team">("lineup");

  // Interactive Lineup Editor State
  const [selectedMatchId, setSelectedMatchId] = useState<number>(0);
  const [formation, setFormation] = useState<string>("4-3-3");
  const [nodes, setNodes] = useState<PitchNode[]>([]);
  const [subIds, setSubIds] = useState<number[]>([]);
  const [captainId, setCaptainId] = useState<number | null>(null);
  const [gkId, setGkId] = useState<number | null>(null);
  const [coachNotes, setCoachNotes] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<number | null>(0);
  const [saving, setSaving] = useState(false);

  // Registration & Transfer Request Form state
  const [reqType, setReqType] = useState<"new_registration" | "correction">("new_registration");
  const [existingPlayerId, setExistingPlayerId] = useState<string>("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dob, setDob] = useState("");
  const [studentId, setStudentId] = useState("");
  const [pos, setPos] = useState<"GK" | "DEF" | "MID" | "FWD">("MID");
  const [jersey, setJersey] = useState("20");
  const [heightCm, setHeightCm] = useState("178");
  const [photoUrl, setPhotoUrl] = useState("");
  const [reqNotes, setReqNotes] = useState("");

  const [trPublicId, setTrPublicId] = useState("");
  const [trJersey, setTrJersey] = useState("24");
  const [trReason, setTrReason] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hydrateEditorForMatch = useCallback((matchId: number, payload: any) => {
    setSelectedMatchId(matchId);
    const squad: SquadMember[] = payload.squad ?? [];
    const squadById = new Map(squad.map((s) => [s.playerId, s]));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const existing = (payload.lineups ?? []).find((l: any) => l.matchId === matchId);

    if (existing) {
      setFormation(existing.formation);
      setCoachNotes(existing.coachNotes || "");
      const template = getFormationSlots(existing.formation);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const starters = (existing.players ?? []).filter((p: any) => p.slotType === "starter");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const subs = (existing.players ?? []).filter((p: any) => p.slotType === "substitute");

      const built: PitchNode[] = template.map((slot, idx) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const matchP = starters.find((s: any) => s.slotIndex === idx) ?? starters[idx];
        const info = matchP ? squadById.get(matchP.playerId) : undefined;
        return {
          slotIndex: idx,
          playerId: matchP ? matchP.playerId : null,
          positionLabel: matchP?.positionLabel ?? slot.label,
          pitchX: matchP?.pitchX ?? slot.x,
          pitchY: matchP?.pitchY ?? slot.y,
          jerseyNumber: info?.jerseyNumber ?? matchP?.jerseyNumber,
          fullName: info?.fullName,
          isCaptain: Boolean(matchP?.isCaptain),
          isGoalkeeper: Boolean(matchP?.isGoalkeeper),
        };
      });

      setNodes(built);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setSubIds(subs.map((s: any) => s.playerId));
      setCaptainId(existing.captainPlayerId ?? null);
      setGkId(existing.goalkeeperPlayerId ?? null);
    } else {
      const template = getFormationSlots("4-3-3");
      setFormation("4-3-3");
      setCoachNotes("");
      setNodes(
        template.map((slot, idx) => ({
          slotIndex: idx,
          playerId: null,
          positionLabel: slot.label,
          pitchX: slot.x,
          pitchY: slot.y,
          isCaptain: false,
          isGoalkeeper: idx === 0,
        }))
      );
      setSubIds([]);
      setCaptainId(null);
      setGkId(null);
    }
    setSelectedSlot(0);
  }, []);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/coach/portal", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Unable to load Coach Portal.");
        return;
      }
      setData(d);
      const firstEditable =
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (d.matches ?? []).find((m: any) => !m.isLocked) ?? d.matches?.[0];
      if (firstEditable) {
        hydrateEditorForMatch(selectedMatchId || firstEditable.id, d);
      }
    } catch {
      setError("Network error. Coach Portal requires an active server connection.");
    } finally {
      setLoading(false);
    }
  }, [hydrateEditorForMatch, selectedMatchId]);

  useEffect(() => {
    void loadPortal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return <div className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />;
  }

  if (error || !data?.team) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
        <ShieldAlert className="mb-2 h-6 w-6" />
        <p className="font-bold">Coach Access Notice</p>
        <p className="mt-1 text-xs">{error || "No team assignment found."}</p>
      </div>
    );
  }

  const squad: SquadMember[] = data.squad ?? [];
  const eligibleSquad = squad.filter((s) => s.registrationStatus === "approved");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const activeMatch = (data.matches ?? []).find((m: any) => m.id === selectedMatchId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const activeLineup = (data.lineups ?? []).find((l: any) => l.matchId === selectedMatchId);
  const isReadOnly =
    Boolean(activeMatch?.isLocked) ||
    activeLineup?.status === "locked" ||
    activeLineup?.status === "approved";

  const starterPlayerIds = new Set(
    nodes.map((n) => n.playerId).filter((id): id is number => id !== null)
  );

  const changeFormation = (nextForm: string) => {
    setFormation(nextForm);
    const tpl = getFormationSlots(nextForm);
    setNodes((prev) =>
      tpl.map((slot, idx) => {
        const old = prev[idx];
        return {
          slotIndex: idx,
          playerId: old?.playerId ?? null,
          positionLabel: slot.label,
          pitchX: slot.x,
          pitchY: slot.y,
          jerseyNumber: old?.jerseyNumber,
          fullName: old?.fullName,
          isCaptain: old?.isCaptain ?? false,
          isGoalkeeper: idx === 0,
        };
      })
    );
  };

  const assignPlayerToSlot = (player: SquadMember) => {
    if (isReadOnly) return;
    if (player.registrationStatus !== "approved") {
      setError(`${player.fullName} is ${player.registrationStatus} and ineligible.`);
      return;
    }
    const targetSlot =
      selectedSlot !== null
        ? selectedSlot
        : nodes.find((n) => n.playerId === null)?.slotIndex ?? 0;

    setNodes((prev) => {
      const next = prev.map((n) => ({ ...n }));
      const existingSlotIdx = next.findIndex((n) => n.playerId === player.playerId);
      const displaced = next[targetSlot];

      if (existingSlotIdx !== -1 && existingSlotIdx !== targetSlot) {
        // Swap players neatly on pitch
        next[existingSlotIdx] = {
          ...next[existingSlotIdx],
          playerId: displaced.playerId,
          jerseyNumber: displaced.jerseyNumber,
          fullName: displaced.fullName,
          isCaptain: displaced.isCaptain,
        };
      }

      next[targetSlot] = {
        ...next[targetSlot],
        playerId: player.playerId,
        jerseyNumber: player.jerseyNumber,
        fullName: player.fullName,
        isCaptain: captainId === player.playerId,
        isGoalkeeper: targetSlot === 0 || gkId === player.playerId,
      };
      return next;
    });

    if (targetSlot === 0) setGkId(player.playerId);
    setSubIds((prev) => prev.filter((id) => id !== player.playerId));

    // Advance selection to next empty slot for fast picking
    const nextEmpty = nodes.find((n) => n.slotIndex !== targetSlot && n.playerId === null);
    if (nextEmpty) setSelectedSlot(nextEmpty.slotIndex);
  };

  const autoFillBestXI = () => {
    if (isReadOnly) return;
    const tpl = getFormationSlots(formation);
    const pool = [...eligibleSquad];
    const used = new Set<number>();

    const pickByGroup = (group: string) => {
      const match = pool.find((p) => !used.has(p.playerId) && p.primaryPosition === group);
      const any = match ?? pool.find((p) => !used.has(p.playerId));
      if (any) used.add(any.playerId);
      return any ?? null;
    };

    const filled: PitchNode[] = tpl.map((slot, idx) => {
      const p = pickByGroup(slot.roleGroup);
      return {
        slotIndex: idx,
        playerId: p?.playerId ?? null,
        positionLabel: slot.label,
        pitchX: slot.x,
        pitchY: slot.y,
        jerseyNumber: p?.jerseyNumber,
        fullName: p?.fullName,
        isCaptain: false,
        isGoalkeeper: idx === 0,
      };
    });

    const firstGk = filled[0]?.playerId ?? null;
    const defaultCap = filled[5]?.playerId ?? filled[2]?.playerId ?? filled[0]?.playerId ?? null;
    if (defaultCap) {
      for (const n of filled) {
        n.isCaptain = n.playerId === defaultCap;
      }
    }
    setNodes(filled);
    setGkId(firstGk);
    setCaptainId(defaultCap);
    setSubIds(pool.filter((p) => !used.has(p.playerId)).slice(0, 7).map((p) => p.playerId));
  };

  const saveOrSubmitLineup = async (mode: "draft" | "submit") => {
    if (!activeMatch) return;
    setError(null);
    setSaving(true);
    try {
      const starterPayload = nodes
        .filter((n) => n.playerId !== null)
        .map((n) => ({
          playerId: n.playerId!,
          slotType: "starter" as const,
          positionLabel: n.positionLabel,
          slotIndex: n.slotIndex,
          pitchX: n.pitchX,
          pitchY: n.pitchY,
          jerseyNumber: n.jerseyNumber ?? 1,
          isCaptain: n.playerId === captainId,
          isGoalkeeper: n.playerId === gkId,
        }));

      const subPayload = subIds.map((pid, i) => {
        const s = squad.find((m) => m.playerId === pid);
        return {
          playerId: pid,
          slotType: "substitute" as const,
          positionLabel: s?.primaryPosition ?? "SUB",
          slotIndex: 11 + i,
          pitchX: 50,
          pitchY: 97,
          jerseyNumber: s?.jerseyNumber ?? 99,
          isCaptain: false,
          isGoalkeeper: s?.primaryPosition === "GK",
        };
      });

      const res = await fetch("/api/coach/lineups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: activeMatch.id,
          mode,
          formation,
          captainPlayerId: captainId,
          goalkeeperPlayerId: gkId,
          coachNotes,
          players: [...starterPayload, ...subPayload],
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        setError(result.error || "Could not save lineup.");
      } else {
        notify(
          mode === "submit"
            ? `Lineup v${result.version} submitted for Competition Admin approval!`
            : `Lineup draft v${result.version} saved.`
        );
        await loadPortal();
      }
    } catch {
      setError("Network error while saving lineup.");
    } finally {
      setSaving(false);
    }
  };

  const submitRegistrationRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/coach/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "registration",
        requestType: reqType,
        existingPlayerId: reqType === "correction" && existingPlayerId ? Number(existingPlayerId) : null,
        firstName,
        lastName,
        dateOfBirth: dob || null,
        studentIdNumber: studentId || null,
        primaryPosition: pos,
        jerseyNumber: Number(jersey),
        heightCm: heightCm ? Number(heightCm) : null,
        photoUrl: photoUrl || null,
        notes: reqNotes,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Could not submit request.");
    } else {
      notify("Player registration request submitted to administrators for approval.");
      setFirstName("");
      setLastName("");
      setDob("");
      setStudentId("");
      setReqNotes("");
      setPhotoUrl("");
      await loadPortal();
    }
  };

  const submitTransferRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/coach/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "transfer",
        playerPublicId: trPublicId,
        requestedJerseyNumber: trJersey ? Number(trJersey) : null,
        reason: trReason,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Could not submit transfer request.");
    } else {
      notify("Transfer request submitted for administrator review.");
      setTrPublicId("");
      setTrReason("");
      await loadPortal();
    }
  };

  const team = data.team;

  return (
    <div className="space-y-6">
      {/* Team Isolation Banner */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-white shadow-md"
        style={{
          background: `linear-gradient(135deg, #0B1120 0%, ${team.primaryColor}CC 100%)`,
        }}
      >
        <div className="flex items-center gap-4">
          <TeamBadge
            name={team.name}
            shortName={team.shortName}
            logoUrl={team.logoUrl}
            primaryColor={team.primaryColor}
            secondaryColor={team.secondaryColor}
            size="lg"
          />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
              Assigned Team Only • Strict Server Isolation
            </p>
            <h1 className="font-display text-xl font-extrabold sm:text-2xl">{team.name}</h1>
            <p className="text-xs text-slate-200">
              {squad.length} registered players ({eligibleSquad.length} eligible) •{" "}
              {data.standing ? `League Rank #${data.standing.position} (${data.standing.points} pts)` : "Active squad"}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <FormPills form={data.standing?.form ?? ""} />
          <span className="text-[10px] text-slate-200/90">
            Coaches cannot alter scores, standings, or approve own lineups
          </span>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: "lineup", label: "Interactive Lineup Editor", icon: ClipboardList },
          { id: "history", label: `Submitted Lineups (${data.lineups?.length ?? 0})`, icon: History },
          { id: "squad", label: `My Squad (${squad.length})`, icon: Users },
          { id: "requests", label: "Registration & Transfers", icon: UserPlus },
          { id: "stats", label: "Team Statistics", icon: BarChart3 },
          { id: "team", label: "Team Profile & Crest", icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === t.id
                  ? "bg-slate-950 text-white dark:bg-emerald-600"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: INTERACTIVE PITCH LINEUP EDITOR */}
      {tab === "lineup" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Match selector + Formation + Pitch */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Select Fixture
                  </label>
                  <select
                    value={selectedMatchId}
                    onChange={(e) => hydrateEditorForMatch(Number(e.target.value), data)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                  >
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(data.matches ?? []).map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {m.matchdayName}: {m.homeTeam?.shortName} vs {m.awayTeam?.shortName} ({m.status.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Tactical Formation
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={formation}
                      disabled={isReadOnly}
                      onChange={(e) => changeFormation(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-bold disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950"
                    >
                      {FORMATION_NAMES.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={autoFillBestXI}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                        title="Auto-fill 11 eligible players by position"
                      >
                        <Wand2 className="h-3.5 w-3.5" /> Auto XI
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {activeMatch && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800">
                  <span>
                    Kickoff: <strong className="font-mono text-slate-800 dark:text-slate-200">{formatDateTime(activeMatch.kickoffAt)}</strong> •
                    Deadline: <strong className="font-mono text-amber-600">{formatDateTime(activeMatch.deadlineAt)}</strong>
                  </span>
                  <WorkflowBadge status={activeLineup?.status ?? "draft"} />
                </div>
              )}

              {activeLineup?.status === "rejected" && activeLineup.rejectionReason && (
                <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                  <p className="font-bold">Lineup Rejected by Administrator — Please Correct &amp; Resubmit:</p>
                  <p className="mt-0.5">{activeLineup.rejectionReason}</p>
                </div>
              )}

              {isReadOnly && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 p-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <Lock className="h-4 w-4 shrink-0" />
                  {activeLineup?.status === "approved"
                    ? "This lineup is officially approved. Contact a Competition Admin for adjustments."
                    : "Match has kicked off or concluded — lineup is locked."}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <FootballPitch
                nodes={nodes}
                teamName={team.name}
                formation={formation}
                primaryColor={team.primaryColor}
                interactive={!isReadOnly}
                selectedSlotIndex={selectedSlot}
                onSelectSlot={(idx) => setSelectedSlot(idx)}
                onMoveSlot={(idx, x, y) => {
                  setNodes((prev) =>
                    prev.map((n) => (n.slotIndex === idx ? { ...n, pitchX: x, pitchY: y } : n))
                  );
                }}
              />
            </div>
          </div>

          {/* Right: Squad Picker, Captain/GK controls, Bench, Save/Submit */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-extrabold">
                  Starting XI ({starterPlayerIds.size}/11) &amp; Bench ({subIds.length})
                </h2>
                {selectedSlot !== null && nodes[selectedSlot] && (
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                    Active slot: {nodes[selectedSlot].positionLabel}
                  </span>
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                    Captain (C)
                  </label>
                  <select
                    disabled={isReadOnly}
                    value={captainId ?? ""}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : null;
                      setCaptainId(val);
                      setNodes((prev) => prev.map((n) => ({ ...n, isCaptain: n.playerId === val })));
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">Select captain...</option>
                    {nodes
                      .filter((n) => n.playerId !== null)
                      .map((n) => (
                        <option key={n.playerId} value={n.playerId!}>
                          #{n.jerseyNumber} {n.fullName}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                    Goalkeeper (GK)
                  </label>
                  <select
                    disabled={isReadOnly}
                    value={gkId ?? ""}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : null;
                      setGkId(val);
                      setNodes((prev) => prev.map((n) => ({ ...n, isGoalkeeper: n.playerId === val })));
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">Select GK...</option>
                    {nodes
                      .filter((n) => n.playerId !== null)
                      .map((n) => (
                        <option key={n.playerId} value={n.playerId!}>
                          #{n.jerseyNumber} {n.fullName}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Squad list with click to assign XI or Sub */}
              <div className="mt-4 max-h-80 space-y-1.5 overflow-y-auto pr-1 scrollbar-thin">
                {squad.map((p) => {
                  const inXI = starterPlayerIds.has(p.playerId);
                  const inSub = subIds.includes(p.playerId);
                  const suspended = p.registrationStatus !== "approved";
                  return (
                    <div
                      key={p.playerId}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                        suspended
                          ? "border-rose-200 bg-rose-50/50 opacity-60 dark:border-rose-900 dark:bg-rose-950/20"
                          : inXI
                          ? "border-emerald-400 bg-emerald-50/60 dark:border-emerald-700 dark:bg-emerald-950/30"
                          : inSub
                          ? "border-blue-300 bg-blue-50/50 dark:border-blue-800 dark:bg-blue-950/20"
                          : "border-slate-100 dark:border-slate-800"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900 dark:text-white">
                          <span className="mr-1.5 font-mono text-slate-400">#{p.jerseyNumber}</span>
                          {p.fullName}
                        </p>
                        <p className="font-mono text-[10px] text-slate-500">
                          {p.primaryPosition} • {p.publicId}
                          {suspended && <span className="ml-1 font-bold text-rose-600 uppercase">({p.registrationStatus})</span>}
                        </p>
                      </div>
                      {!isReadOnly && !suspended && (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => assignPlayerToSlot(p)}
                            className={`rounded-md px-2 py-1 text-[10px] font-bold ${
                              inXI
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-100 text-slate-700 hover:bg-emerald-600 hover:text-white dark:bg-slate-800 dark:text-slate-200"
                            }`}
                          >
                            {inXI ? "In XI" : "XI"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (inXI) {
                                setNodes((prev) =>
                                  prev.map((n) =>
                                    n.playerId === p.playerId
                                      ? { ...n, playerId: null, fullName: undefined, jerseyNumber: undefined, isCaptain: false }
                                      : n
                                  )
                                );
                              }
                              setSubIds((prev) =>
                                prev.includes(p.playerId)
                                  ? prev.filter((x) => x !== p.playerId)
                                  : [...prev, p.playerId]
                              );
                            }}
                            className={`rounded-md px-2 py-1 text-[10px] font-bold ${
                              inSub
                                ? "bg-blue-600 text-white"
                                : "bg-slate-100 text-slate-700 hover:bg-blue-600 hover:text-white dark:bg-slate-800 dark:text-slate-200"
                            }`}
                          >
                            {inSub ? "Sub ✓" : "Sub"}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4">
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                  Coach Tactical / Administrative Notes
                </label>
                <textarea
                  rows={2}
                  disabled={isReadOnly}
                  value={coachNotes}
                  onChange={(e) => setCoachNotes(e.target.value)}
                  placeholder="Optional note for competition administrator..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              {!isReadOnly && (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveOrSubmitLineup("draft")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <Save className="h-3.5 w-3.5" /> Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveOrSubmitLineup("submit")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" /> Submit for Approval
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PREVIOUSLY SUBMITTED LINEUPS */}
      {tab === "history" && (
        <div className="space-y-3">
          {(data.lineups ?? []).length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
              No saved or submitted lineups yet.
            </p>
          ) : (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            data.lineups.map((l: any) => {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const m = (data.matches ?? []).find((x: any) => x.id === l.matchId);
              return (
                <div
                  key={l.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm">
                        Match #{l.matchId}: {m?.homeTeam?.shortName} vs {m?.awayTeam?.shortName}
                      </span>
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
                        {l.formation}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">v{l.version}</span>
                    </div>
                    <p className="mt-1 text-slate-500">
                      Updated {formatDateTime(l.updatedAt)} • {l.players?.filter((p: { slotType: string }) => p.slotType === "starter").length ?? 0} starters,{" "}
                      {l.players?.filter((p: { slotType: string }) => p.slotType === "substitute").length ?? 0} subs
                    </p>
                    {l.rejectionReason && (
                      <p className="mt-1 font-semibold text-rose-600">
                        Rejection reason: {l.rejectionReason}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <WorkflowBadge status={l.status} />
                    <button
                      type="button"
                      onClick={() => {
                        hydrateEditorForMatch(l.matchId, data);
                        setTab("lineup");
                      }}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold hover:border-emerald-500 dark:border-slate-700"
                    >
                      Open in Editor
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: MY SQUAD */}
      {tab === "squad" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <th className="py-3 pl-5 pr-2">#</th>
                  <th className="px-2 py-3">Digital ID</th>
                  <th className="px-2 py-3">Photo</th>
                  <th className="px-2 py-3">Player</th>
                  <th className="px-2 py-3">Position</th>
                  <th className="px-2 py-3">Role</th>
                  <th className="py-3 pl-2 pr-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {squad.map((p) => (
                  <tr key={p.playerId}>
                    <td className="py-3 pl-5 pr-2 font-mono font-bold">{p.jerseyNumber}</td>
                    <td className="px-2 py-3 font-mono text-emerald-600">
                      <Link href={`/players/${p.publicId}`} target="_blank" className="hover:underline">
                        {p.publicId}
                      </Link>
                    </td>
                    <td className="px-2 py-3">
                      <PlayerPhotoCell
                        playerId={p.playerId}
                        name={p.fullName}
                        photoUrl={p.photoUrl}
                        onChanged={(m) => {
                          notify(m);
                          void loadPortal();
                        }}
                      />
                    </td>
                    <td className="px-2 py-3 font-bold">{p.fullName}</td>
                    <td className="px-2 py-3 font-mono">{p.primaryPosition}</td>
                    <td className="px-2 py-3 text-slate-500">{p.squadRole}</td>
                    <td className="py-3 pl-2 pr-5">
                      <WorkflowBadge status={p.registrationStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TEAM PROFILE & CREST */}
      {tab === "team" && data.team && (
        <TeamProfileEditor
          team={data.team}
          onSaved={(m) => {
            notify(m);
            void loadPortal();
          }}
        />
      )}

      {/* TAB 4: REGISTRATION, CORRECTION & TRANSFER REQUESTS */}
      {tab === "requests" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={(e) => void submitRegistrationRequest(e)}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display text-base font-extrabold">
              Request Player Registration / Correction
            </h2>
            <p className="text-[11px] text-slate-500">
              All requests require Super Admin / Competition Admin verification before altering official records.
            </p>
            <select
              value={reqType}
              onChange={(e) => setReqType(e.target.value as "new_registration" | "correction")}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="new_registration">New Player Registration</option>
              <option value="correction">Record Correction (Existing Squad Player)</option>
            </select>

            {reqType === "correction" && (
              <select
                required
                value={existingPlayerId}
                onChange={(e) => {
                  setExistingPlayerId(e.target.value);
                  const found = squad.find((s) => String(s.playerId) === e.target.value);
                  if (found) {
                    setFirstName(found.firstName);
                    setLastName(found.lastName);
                    setPos(found.primaryPosition as "GK" | "DEF" | "MID" | "FWD");
                    setJersey(String(found.jerseyNumber));
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">Choose player to correct...</option>
                {squad.map((p) => (
                  <option key={p.playerId} value={p.playerId}>
                    {p.publicId} — {p.fullName}
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="First Name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                required
                placeholder="Last Name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                aria-label="Date of birth"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                placeholder="Student / Matric ID (Private)"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <select
                value={pos}
                onChange={(e) => setPos(e.target.value as "GK" | "DEF" | "MID" | "FWD")}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="GK">GK</option>
                <option value="DEF">DEF</option>
                <option value="MID">MID</option>
                <option value="FWD">FWD</option>
              </select>
              <input
                type="number"
                min={1}
                max={99}
                required
                placeholder="Jersey #"
                value={jersey}
                onChange={(e) => setJersey(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="number"
                min={120}
                max={230}
                placeholder="Height cm"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <ImageUploader
              category="player_photo"
              label="Upload Player Photo (Optional)"
              onUploaded={(url) => setPhotoUrl(url)}
            />

            <textarea
              rows={2}
              placeholder="Eligibility notes or correction details..."
              value={reqNotes}
              onChange={(e) => setReqNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />

            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              Submit Registration Request
            </button>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <p className="text-[11px] font-bold uppercase text-slate-500">Recent Requests</p>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data.registrationRequests ?? []).slice(0, 6).map((r: any) => (
                <div key={r.id} className="flex items-center justify-between text-xs">
                  <span>
                    {r.firstName} {r.lastName} (#{r.jerseyNumber} {r.primaryPosition})
                  </span>
                  <WorkflowBadge status={r.status} />
                </div>
              ))}
            </div>
          </form>

          <form
            onSubmit={(e) => void submitTransferRequest(e)}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display text-base font-extrabold">Request Incoming Player Transfer</h2>
            <p className="text-[11px] text-slate-500">
              Enter the player&apos;s permanent Digital ID (e.g. UFL-2026-0018). History across seasons is preserved on approval.
            </p>
            <input
              required
              placeholder="Player Digital ID (e.g. UFL-2026-0018)"
              value={trPublicId}
              onChange={(e) => setTrPublicId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="number"
              min={1}
              max={99}
              placeholder="Requested Jersey #"
              value={trJersey}
              onChange={(e) => setTrJersey(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              rows={3}
              required
              placeholder="Transfer justification / inter-department clearance notes..."
              value={trReason}
              onChange={(e) => setTrReason(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 dark:bg-emerald-600"
            >
              Submit Transfer Request
            </button>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <p className="text-[11px] font-bold uppercase text-slate-500">Transfer History</p>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data.transferRequests ?? []).map((t: any) => (
                <div key={t.id} className="flex items-center justify-between text-xs">
                  <span>Player #{t.playerId} (Team #{t.fromTeamId} → #{t.toTeamId})</span>
                  <WorkflowBadge status={t.status} />
                </div>
              ))}
            </div>
          </form>
        </div>
      )}

      {/* TAB 5: TEAM STATISTICS */}
      {tab === "stats" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "League Position", val: data.standing ? `#${data.standing.position}` : "—" },
            { label: "Points", val: data.standing?.points ?? 0 },
            { label: "W / D / L", val: `${data.standing?.won ?? 0} / ${data.standing?.drawn ?? 0} / ${data.standing?.lost ?? 0}` },
            { label: "Goals For : Against", val: `${data.standing?.goalsFor ?? 0} : ${data.standing?.goalsAgainst ?? 0}` },
            { label: "Clean Sheets", val: data.teamStatistics?.cleanSheets ?? 0 },
            { label: "Avg Possession", val: `${data.teamStatistics?.avgPossession ?? 50}%` },
            { label: "Yellow Cards", val: data.teamStatistics?.yellowCards ?? 0 },
            { label: "Red Cards", val: data.teamStatistics?.redCards ?? 0 },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="font-mono text-2xl font-extrabold">{k.val}</p>
              <p className="text-xs font-semibold text-slate-500">{k.label}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
