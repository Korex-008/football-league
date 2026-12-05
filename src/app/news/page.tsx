import React from "react";
import Link from "next/link";
import { db } from "@/db";
import { newsArticles, mediaAssets } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { Megaphone, Newspaper, Camera, PlayCircle } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { SamplePill } from "@/components/ui/StatusBadge";
import { getPublicAnnouncements } from "@/lib/public-queries";
import { formatMatchDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "News & Media",
};

const CATEGORIES = [
  { id: "all", label: "All Stories" },
  { id: "preview", label: "Match Previews" },
  { id: "report", label: "Match Reports" },
  { id: "announcement", label: "Announcements" },
  { id: "interview", label: "Interviews" },
  { id: "media", label: "Media & Highlights" },
];

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const activeCat = sp.category || "all";
  const query = (sp.q || "").trim().toLowerCase();

  const [articles, announcements, gallery] = await Promise.all([
    db
      .select()
      .from(newsArticles)
      .where(
        activeCat !== "all"
          ? and(eq(newsArticles.status, "published"), eq(newsArticles.category, activeCat))
          : eq(newsArticles.status, "published")
      )
      .orderBy(desc(newsArticles.isFeatured), desc(newsArticles.publishedAt)),
    getPublicAnnouncements(8),
    db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.approvalStatus, "approved"))
      .orderBy(desc(mediaAssets.createdAt))
      .limit(8),
  ]);

  const filtered = query
    ? articles.filter(
        (a) =>
          a.title.toLowerCase().includes(query) ||
          a.excerpt.toLowerCase().includes(query) ||
          a.content.toLowerCase().includes(query)
      )
    : articles;

  return (
    <PublicShell>
      <div className="border-b border-slate-200 bg-[#0B1120] py-8 text-white dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Competition Editorial Desk
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
            News, Reports &amp; Media
          </h1>
          <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
            Match previews, post-match reports, official notices, interviews, and approved photography.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Category Filter Tabs */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <Link
                key={c.id}
                href={c.id === "all" ? "/news" : `/news?category=${c.id}`}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  activeCat === c.id
                    ? "bg-[#0B1120] text-white dark:bg-emerald-600"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                }`}
              >
                {c.label}
              </Link>
            ))}
          </div>

          <form method="GET" action="/news" className="flex items-center gap-2">
            {activeCat !== "all" && <input type="hidden" name="category" value={activeCat} />}
            <input
              type="search"
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder="Search articles..."
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Search
            </button>
          </form>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Articles Grid */}
          <div className="lg:col-span-8">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
                No published articles match your filter.
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2">
                {filtered.map((art) => (
                  <Link
                    key={art.id}
                    href={`/news/${art.slug}`}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
                      {art.coverImageUrl ? (
                        <img
                          src={art.coverImageUrl}
                          alt={art.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-emerald-400">
                          <Newspaper className="h-10 w-10" />
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-slate-950/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        {art.category}
                      </span>
                      {art.videoUrl && (
                        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          <PlayCircle className="h-3 w-3" /> Video
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span>{art.publishedAt ? formatMatchDate(art.publishedAt) : "Recent"}</span>
                        {art.isSample && <SamplePill />}
                      </div>
                      <h2 className="mt-2 font-display text-base font-extrabold leading-snug text-slate-900 group-hover:text-emerald-600 dark:text-white dark:group-hover:text-emerald-400">
                        {art.title}
                      </h2>
                      <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-3">
                        {art.excerpt}
                      </p>
                      <p className="mt-4 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Read full story →
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Official Announcements Rail */}
          <aside className="space-y-6 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center gap-2 font-display text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                <Megaphone className="h-4 w-4 text-emerald-600" />
                Official Announcements
              </h2>
              <div className="mt-4 space-y-3">
                {announcements.length === 0 ? (
                  <p className="text-xs text-slate-500">No active public announcements.</p>
                ) : (
                  announcements.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-xl border p-3.5 text-xs ${
                        a.severity === "urgent"
                          ? "border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30"
                          : a.severity === "important"
                          ? "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30"
                          : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60"
                      }`}
                    >
                      <p className="font-bold text-slate-900 dark:text-white">{a.title}</p>
                      <p className="mt-1 text-slate-600 dark:text-slate-300">{a.body}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {gallery.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="flex items-center gap-2 font-display text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                  <Camera className="h-4 w-4 text-emerald-600" />
                  Approved Gallery
                </h2>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {gallery.slice(0, 6).map((img) => (
                    <div
                      key={img.id}
                      className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 aspect-[4/3] bg-slate-900"
                    >
                      <img
                        src={img.url}
                        alt={img.altText || img.originalName}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </PublicShell>
  );
}
