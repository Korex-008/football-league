"use client";

import React from "react";
import { FileText } from "lucide-react";
import { exportTableToPdf } from "@/lib/pdf-export";

export function TeamSquadPdfButton({
  teamName,
  competitionName,
  slug,
  squad,
}: {
  teamName: string;
  competitionName: string;
  slug: string;
  squad: Array<{
    publicId: string;
    jerseyNumber: number;
    fullName: string;
    primaryPosition: string;
    squadRole: string;
    registrationStatus: string;
    goals: number;
    assists: number;
    appearances: number;
  }>;
}) {
  return (
    <button
      type="button"
      onClick={() =>
        exportTableToPdf({
          title: `${teamName} — Official Squad Roster`,
          subtitle: `${squad.length} registered players`,
          competitionName,
          fileName: `ufl-squad-${slug}.pdf`,
          headers: ["#", "Player ID", "Full Name", "Pos", "Role", "Apps", "G", "A", "Status"],
          rows: squad.map((p) => [
            p.jerseyNumber,
            p.publicId,
            p.fullName,
            p.primaryPosition,
            p.squadRole,
            p.appearances,
            p.goals,
            p.assists,
            p.registrationStatus,
          ]),
        })
      }
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
    >
      <FileText className="h-3.5 w-3.5 text-emerald-600" /> Squad PDF
    </button>
  );
}
