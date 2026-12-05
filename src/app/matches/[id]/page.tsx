import React from "react";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/layout/PublicShell";
import { MatchCentreClient } from "@/components/public/MatchCentreClient";
import { getMatchCentreData } from "@/lib/public-queries";
import { getBrandingSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function MatchCentrePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const matchId = Number(id);
  if (!Number.isInteger(matchId) || matchId <= 0) notFound();

  const [data, branding] = await Promise.all([
    getMatchCentreData(matchId),
    getBrandingSettings(),
  ]);

  if (!data) notFound();

  return (
    <PublicShell>
      <MatchCentreClient initialData={data} brandingName={branding.competitionName} />
    </PublicShell>
  );
}
