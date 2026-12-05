import React from "react";
import { cn } from "@/lib/utils";

interface TeamBadgeProps {
  name: string;
  shortName: string;
  logoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_MAP = {
  xs: "h-6 w-6 text-[9px]",
  sm: "h-8 w-8 text-[10px]",
  md: "h-10 w-10 text-xs",
  lg: "h-14 w-14 text-sm",
  xl: "h-20 w-20 text-lg",
};

export function TeamBadge({
  name,
  shortName,
  logoUrl,
  primaryColor = "#059669",
  secondaryColor = "#0F172A",
  size = "md",
  className,
}: TeamBadgeProps) {
  const safePrimary = primaryColor && /^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#059669";
  const safeSecondary =
    secondaryColor && /^#[0-9a-fA-F]{6}$/.test(secondaryColor) ? secondaryColor : "#0F172A";

  if (logoUrl && logoUrl.trim().length > 0) {
    return (
      <div
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-700/80 dark:bg-slate-900",
          SIZE_MAP[size],
          className
        )}
        title={name}
      >
        <img
          src={logoUrl}
          alt={`${name} crest`}
          loading="lazy"
          className="h-full w-full object-contain p-0.5"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center select-none font-display font-extrabold tracking-tight text-white shadow-sm",
        SIZE_MAP[size],
        className
      )}
      title={name}
      aria-label={`${name} badge`}
      style={{
        background: `linear-gradient(145deg, ${safePrimary} 0%, ${safeSecondary} 100%)`,
        clipPath: "polygon(50% 2%, 95% 18%, 88% 72%, 50% 98%, 12% 72%, 5% 18%)",
      }}
    >
      <span className="drop-shadow-xs">{shortName.slice(0, 3).toUpperCase()}</span>
    </div>
  );
}
