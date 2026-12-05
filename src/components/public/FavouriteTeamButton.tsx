"use client";

import React, { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { getFavouriteTeamSlug, setFavouriteTeamSlug } from "@/lib/offline-queue";

export function FavouriteTeamButton({
  slug,
  teamName,
  compact = false,
}: {
  slug: string;
  teamName: string;
  compact?: boolean;
}) {
  const [isFav, setIsFav] = useState(false);

  useEffect(() => {
    setIsFav(getFavouriteTeamSlug() === slug);
    const handler = (e: Event) => {
      const next = (e as CustomEvent<{ slug: string | null }>).detail?.slug;
      setIsFav(next === slug);
    };
    window.addEventListener("ufl:favourite-changed", handler);
    return () => window.removeEventListener("ufl:favourite-changed", handler);
  }, [slug]);

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const next = isFav ? null : slug;
    setFavouriteTeamSlug(next);
    setIsFav(!isFav);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={isFav}
      title={isFav ? `Unfollow ${teamName}` : `Set ${teamName} as favourite team`}
      className={`inline-flex items-center gap-1.5 rounded-lg border text-xs font-semibold transition ${
        compact ? "p-1.5" : "px-3 py-1.5"
      } ${
        isFav
          ? "border-rose-500 bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300"
          : "border-slate-200 bg-white text-slate-600 hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
      }`}
    >
      <Heart className={`h-3.5 w-3.5 ${isFav ? "fill-current" : ""}`} />
      {!compact && <span>{isFav ? "Favourite Team" : "Follow Team"}</span>}
    </button>
  );
}
