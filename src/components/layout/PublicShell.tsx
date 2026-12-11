import React from "react";
import { getBrandingSettings } from "@/lib/settings";
import { PublicHeader } from "./PublicHeader";
import { PublicFooter } from "./PublicFooter";
import { ScrollProgress } from "@/components/motion/ScrollProgress";
import { MusicToggle } from "@/components/motion/MusicToggle";

export async function PublicShell({ children }: { children: React.ReactNode }) {
  const branding = await getBrandingSettings();

  return (
    <div className="flex min-h-screen flex-col">
      <ScrollProgress />
      <MusicToggle competitionName={branding.competitionName} />
      <PublicHeader branding={branding} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <PublicFooter branding={branding} />
    </div>
  );
}
