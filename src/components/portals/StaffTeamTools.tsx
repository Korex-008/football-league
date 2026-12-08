"use client";

import React, { useState } from "react";
import { Save, Camera } from "lucide-react";
import { ImageUploader } from "@/components/ui/ImageUploader";
import { TeamBadge } from "@/components/ui/TeamBadge";

interface TeamLike {
  name: string;
  shortName: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  homeGround: string | null;
  coachName: string | null;
  managerName: string | null;
  foundedYear: number | null;
  bio: string | null;
}

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-amber-400 dark:border-slate-700 dark:bg-slate-950";

/** Lets a coach or manager edit their own team's public profile, crest included. */
export function TeamProfileEditor({
  team,
  onSaved,
}: {
  team: TeamLike;
  onSaved: (message: string) => void;
}) {
  const [logoUrl, setLogoUrl] = useState(team.logoUrl ?? "");
  const [primaryColor, setPrimaryColor] = useState(team.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(team.secondaryColor);
  const [homeGround, setHomeGround] = useState(team.homeGround ?? "");
  const [coachName, setCoachName] = useState(team.coachName ?? "");
  const [managerName, setManagerName] = useState(team.managerName ?? "");
  const [foundedYear, setFoundedYear] = useState(team.foundedYear ? String(team.foundedYear) : "");
  const [bio, setBio] = useState(team.bio ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/coach/team", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logoUrl: logoUrl || null,
          primaryColor,
          secondaryColor,
          homeGround: homeGround || null,
          coachName: coachName || null,
          managerName: managerName || null,
          foundedYear: foundedYear ? Number(foundedYear) : null,
          bio,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.error || "Could not save the team profile.");
        return;
      }
      onSaved("Team profile saved. It is now live on the public site.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void save(e)}
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center gap-4">
        <TeamBadge
          name={team.name}
          shortName={team.shortName}
          logoUrl={logoUrl || null}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          size="lg"
        />
        <div className="space-y-1.5">
          <p className="text-sm font-bold">Team crest</p>
          <ImageUploader
            category="team_logo"
            label="Upload crest (JPG/PNG/WEBP, max 3MB)"
            showUrl={false}
            onUploaded={(url) => setLogoUrl(url)}
          />
          <p className="text-xs text-slate-500">Save the form to publish the new crest.</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-semibold">
          Main colour
          <div className="flex gap-2">
            <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-200 dark:border-slate-700" />
            <input value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className={inputCls} />
          </div>
        </label>
        <label className="space-y-1 text-xs font-semibold">
          Second colour
          <div className="flex gap-2">
            <input type="color" value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-200 dark:border-slate-700" />
            <input value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} className={inputCls} />
          </div>
        </label>
        <label className="space-y-1 text-xs font-semibold">
          Coach name
          <input value={coachName} onChange={(e) => setCoachName(e.target.value)} className={inputCls} maxLength={100} />
        </label>
        <label className="space-y-1 text-xs font-semibold">
          Team manager name
          <input value={managerName} onChange={(e) => setManagerName(e.target.value)} className={inputCls} maxLength={100} />
        </label>
        <label className="space-y-1 text-xs font-semibold">
          Home ground
          <input value={homeGround} onChange={(e) => setHomeGround(e.target.value)} className={inputCls} maxLength={120} />
        </label>
        <label className="space-y-1 text-xs font-semibold">
          Year founded
          <input value={foundedYear} onChange={(e) => setFoundedYear(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" className={inputCls} />
        </label>
      </div>

      <label className="block space-y-1 text-xs font-semibold">
        About the team
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={4} maxLength={1200} className={inputCls} />
      </label>

      {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
      >
        <Save className="h-4 w-4" />
        {saving ? "Saving..." : "Save team profile"}
      </button>
    </form>
  );
}

/** Photo + change control for one squad member. */
export function PlayerPhotoCell({
  playerId,
  name,
  photoUrl,
  onChanged,
}: {
  playerId: number;
  name: string;
  photoUrl: string | null;
  onChanged: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (url: string) => {
    setError(null);
    const res = await fetch("/api/coach/player-photo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId, photoUrl: url }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(d.error || "Could not save the photo.");
      return;
    }
    setOpen(false);
    onChanged(`Photo updated for ${name}.`);
  };

  return (
    <div className="flex items-center gap-2">
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt={name} className="h-10 w-10 rounded-full object-cover ring-1 ring-slate-300 dark:ring-slate-700" />
      ) : (
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 text-slate-500 dark:bg-slate-800">
          <Camera className="h-4 w-4" />
        </span>
      )}
      <div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:border-amber-400 dark:border-slate-700"
        >
          {photoUrl ? "Change" : "Add photo"}
        </button>
        {open && (
          <div className="mt-2">
            <ImageUploader category="player_photo" label="Choose photo" showUrl={false} onUploaded={(u) => void save(u)} />
          </div>
        )}
        {error && <p className="mt-1 text-[11px] text-rose-600">{error}</p>}
      </div>
    </div>
  );
}
