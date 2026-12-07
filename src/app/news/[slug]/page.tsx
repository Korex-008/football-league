import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { newsArticles } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { Calendar, User, PlayCircle, ArrowRight } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { SamplePill } from "@/components/ui/StatusBadge";
import { ShareButton } from "@/components/ui/ShareAndQr";
import { formatMatchDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [article] = await db
    .select()
    .from(newsArticles)
    .where(and(eq(newsArticles.slug, slug), eq(newsArticles.status, "published")))
    .limit(1);

  if (!article) notFound();

  return (
    <PublicShell>
      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Link href="/news" className="text-xs font-semibold text-emerald-600 hover:underline">
          ← Back to News &amp; Media
        </Link>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
            {article.category}
          </span>
          {article.isSample && <SamplePill />}
        </div>

        <h1 className="mt-4 font-display text-4xl font-extrabold uppercase leading-[0.95] text-slate-900 dark:text-white sm:text-6xl">
          {article.title}
        </h1>

        <p className="mt-3 text-base text-slate-600 dark:text-slate-300">{article.excerpt}</p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-slate-200 py-3.5 text-xs text-slate-500 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-emerald-600" />
              {article.authorName}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-emerald-600" />
              {article.publishedAt ? formatMatchDate(article.publishedAt) : "Published"}
            </span>
          </div>
          <ShareButton title={article.title} text={article.excerpt} path={`/news/${article.slug}`} />
        </div>

        {article.coverImageUrl && (
          <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-slate-900 shadow-sm dark:border-slate-800">
            <img
              src={article.coverImageUrl}
              alt={article.title}
              className="w-full object-cover max-h-[460px]"
            />
          </div>
        )}

        <div className="mt-8 space-y-5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
          {article.content.split(/\n\n+/).map((para, i) => (
            <p key={i} className="whitespace-pre-line">
              {para}
            </p>
          ))}
        </div>

        {article.videoUrl && (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Approved Video Highlight (Click to open — zero autoplay for mobile data savings)
            </p>
            <a
              href={article.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <PlayCircle className="h-4 w-4" /> Watch Highlight Video
            </a>
          </div>
        )}

        {article.matchId && (
          <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900 dark:bg-emerald-950/30">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  Linked Match Centre
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Inspect full lineups, timeline events, statistics, and official report.
                </p>
              </div>
              <Link
                href={`/matches/${article.matchId}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Open Match Centre <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </article>
    </PublicShell>
  );
}
