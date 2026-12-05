"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  REQUIRED_FOOTER_DEDICATION,
  REQUIRED_FOOTER_POWERED_BY,
} from "./constants";

export function exportTableToPdf(options: {
  title: string;
  subtitle?: string;
  competitionName: string;
  fileName: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  orientation?: "portrait" | "landscape";
  footnote?: string;
}) {
  const doc = new jsPDF({
    orientation: options.orientation ?? "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Broadcast dark header bar
  doc.setFillColor(11, 17, 32);
  doc.rect(0, 0, pageWidth, 68, "F");

  doc.setFillColor(5, 150, 105);
  doc.rect(0, 68, pageWidth, 4, "F");

  doc.setTextColor(16, 185, 129);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(options.competitionName.toUpperCase(), 36, 26);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.text(options.title, 36, 48);

  if (options.subtitle) {
    doc.setTextColor(148, 163, 184);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(options.subtitle, pageWidth - 36, 48, { align: "right" });
  }

  autoTable(doc, {
    startY: 88,
    head: [options.headers],
    body: options.rows.map((r) => r.map((c) => String(c))),
    theme: "grid",
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
      halign: "left",
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [15, 23, 42],
      cellPadding: 6,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    styles: {
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
    },
    margin: { left: 36, right: 36, bottom: 54 },
    didDrawPage: (data) => {
      doc.setDrawColor(226, 232, 240);
      doc.line(36, pageHeight - 36, pageWidth - 36, pageHeight - 36);
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${REQUIRED_FOOTER_DEDICATION}  •  ${REQUIRED_FOOTER_POWERED_BY}`,
        36,
        pageHeight - 20
      );
      doc.text(
        `Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC  •  Page ${data.pageNumber}`,
        pageWidth - 36,
        pageHeight - 20,
        { align: "right" }
      );
    },
  });

  if (options.footnote) {
    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 140;
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(options.footnote, 36, Math.min(finalY + 20, pageHeight - 48));
  }

  doc.save(options.fileName.endsWith(".pdf") ? options.fileName : `${options.fileName}.pdf`);
}

export function downloadCsvBlob(csvContent: string, fileName: string) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName.endsWith(".csv") ? fileName : `${fileName}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadMatchIcs(match: {
  id: number;
  homeTeam: string;
  awayTeam: string;
  kickoffAt: string;
  venue: string;
  competition: string;
}) {
  const start = new Date(match.kickoffAt);
  const end = new Date(start.getTime() + 105 * 60 * 1000);
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aurenix Technology//University Football League//EN",
    "BEGIN:VEVENT",
    `UID:ufl-match-${match.id}@university-football-league`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${match.homeTeam} vs ${match.awayTeam} (${match.competition})`,
    `LOCATION:${match.venue}`,
    `DESCRIPTION:Official fixture reminder. ${REQUIRED_FOOTER_DEDICATION}. ${REQUIRED_FOOTER_POWERED_BY}.`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ufl-match-${match.id}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
