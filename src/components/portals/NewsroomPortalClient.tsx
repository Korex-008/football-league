"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Newspaper, Megaphone, Image as ImageIcon, CheckCircle2, AlertTriangle, Trash2 } from "lucide-react";
import { ImageUploader } from "@/components/ui/ImageUploader";
import { WorkflowBadge } from "@/components/ui/StatusBadge";
import { formatShortDate } from "@/lib/utils";

export function NewsroomPortalClient() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editId, setEditId] = useState<number | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("report");
  const [coverImageUrl, setCoverImageUrl] = useState("/images/news-kickoff.jpg");
  const [videoUrl, setVideoUrl] = useState("");
  const [matchId, setMatchId] = useState("");
  const [status, setStatus] = useState("published");
  const [isFeatured, setIsFeatured] = useState(false);

  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annSeverity, setAnnSeverity] = useState("info");
  const [annPinned, setAnnPinned] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/newsroom/articles", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) setError(d.error || "Unable to load newsroom.");
      else setData(d);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const resetForm = () => {
    setEditId(undefined);
    setTitle("");
    setExcerpt("");
    setContent("");
    setCategory("report");
    setCoverImageUrl("/images/news-kickoff.jpg");
    setVideoUrl("");
    setMatchId("");
    setStatus("published");
    setIsFeatured(false);
  };

  const saveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/newsroom/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "article",
        id: editId,
        title,
        excerpt,
        content,
        category,
        coverImageUrl: coverImageUrl || null,
        videoUrl: videoUrl || null,
        matchId: matchId ? Number(matchId) : null,
        status,
        isFeatured,
      }),
    });
    const d = await res.json();
    if (!res.ok) setError(d.error || "Failed to save article.");
    else {
      setNotice(`Article "${d.article.title}" saved (${d.article.status}).`);
      resetForm();
      await load();
    }
  };

  const saveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/newsroom/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "announcement",
        title: annTitle,
        body: annBody,
        severity: annSeverity,
        isPinned: annPinned,
      }),
    });
    const d = await res.json();
    if (!res.ok) setError(d.error || "Failed to publish announcement.");
    else {
      setNotice("Official announcement published.");
      setAnnTitle("");
      setAnnBody("");
      await load();
    }
  };

  const archiveArticle = async (id: number) => {
    await fetch(`/api/newsroom/articles?id=${id}`, { method: "DELETE" });
    setNotice("Article archived.");
    await load();
  };

  if (loading) return <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#0B1120] p-5 text-white">
        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
          Public Relations &amp; Media Office
        </p>
        <h1 className="mt-1 font-display text-xl font-extrabold">PRO / Newsroom Portal</h1>
        <p className="text-xs text-slate-300">
          Publish match previews, match reports, interviews, official announcements, and verified photos. Official scores and standings are read-only for editors.
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={(e) => void saveArticle(e)}
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7"
        >
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
              <Newspaper className="h-4 w-4 text-emerald-600" />
              {editId ? `Edit Article #${editId}` : "Compose New Article"}
            </h2>
            {editId && (
              <button type="button" onClick={resetForm} className="text-xs text-slate-500 underline">
                Cancel edit
              </button>
            )}
          </div>

          <input
            required
            minLength={4}
            placeholder="Headline..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-950"
          />
          <textarea
            rows={2}
            required
            minLength={10}
            placeholder="Short summary / excerpt..."
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <textarea
            rows={7}
            required
            minLength={20}
            placeholder="Full article body (separate paragraphs with blank lines)..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-950"
          />

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="preview">Match Preview</option>
              <option value="report">Match Report</option>
              <option value="announcement">Announcement</option>
              <option value="interview">Interview</option>
              <option value="media">Media / Highlights</option>
            </select>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="draft">Draft</option>
              <option value="pending_review">Submit for Review</option>
              <option value="published">
                {data?.requireNewsApproval ? "Publish (Requires Admin Review)" : "Publish Now"}
              </option>
            </select>

            <select
              value={matchId}
              onChange={(e) => setMatchId(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Link Match (Optional)</option>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data?.matches ?? []).map((m: any) => (
                <option key={m.id} value={m.id}>
                  Match #{m.id} ({m.status})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <input
              placeholder="Cover Image URL (/images/...)"
              value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              placeholder="Approved Video Highlight URL (optional)"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <ImageUploader
            category="news_cover"
            label="Upload Cover Photo (URL stored in DB)"
            onUploaded={(url) => setCoverImageUrl(url)}
          />

          <label className="flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
            />
            Feature on Home &amp; Newsroom spotlight
          </label>

          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
          >
            {editId ? "Save Article Changes" : "Save Article"}
          </button>
        </form>

        <div className="space-y-6 lg:col-span-5">
          <form
            onSubmit={(e) => void saveAnnouncement(e)}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
              <Megaphone className="h-4 w-4 text-emerald-600" /> Official Public Announcement
            </h2>
            <input
              required
              placeholder="Announcement title"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              rows={3}
              required
              placeholder="Announcement details..."
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="flex items-center justify-between gap-2">
              <select
                value={annSeverity}
                onChange={(e) => setAnnSeverity(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="info">Info</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
              <label className="flex items-center gap-1.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={annPinned}
                  onChange={(e) => setAnnPinned(e.target.checked)}
                />
                Pin top
              </label>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0B1120] px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 dark:bg-emerald-600"
            >
              Publish Announcement
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 font-display text-sm font-extrabold mb-3">
              <ImageIcon className="h-4 w-4 text-emerald-600" /> Media Library ({data?.mediaAssets?.length ?? 0})
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data?.mediaAssets ?? []).slice(0, 9).map((m: any) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCoverImageUrl(m.url)}
                  title={`Click to use ${m.url}`}
                  className="overflow-hidden rounded-lg border border-slate-200 aspect-[4/3] hover:ring-2 hover:ring-emerald-500 dark:border-slate-700"
                >
                  <img src={m.url} alt={m.altText || m.originalName} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Articles Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-3.5 font-display text-sm font-extrabold dark:border-slate-800">
          All Articles ({data?.articles?.length ?? 0})
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {(data?.articles ?? []).map((a: any) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900 dark:text-white truncate">{a.title}</p>
                <p className="text-[11px] text-slate-500">
                  {a.category.toUpperCase()} • {a.authorName} • {formatShortDate(a.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <WorkflowBadge status={a.status} />
                {a.status === "published" && (
                  <Link href={`/news/${a.slug}`} target="_blank" className="text-emerald-600 underline">
                    View
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditId(a.id);
                    setTitle(a.title);
                    setExcerpt(a.excerpt);
                    setContent(a.content);
                    setCategory(a.category);
                    setCoverImageUrl(a.coverImageUrl || "");
                    setVideoUrl(a.videoUrl || "");
                    setMatchId(a.matchId ? String(a.matchId) : "");
                    setStatus(a.status);
                    setIsFeatured(Boolean(a.isFeatured));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="rounded-md border border-slate-200 px-2 py-1 font-semibold dark:border-slate-700"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void archiveArticle(a.id)}
                  aria-label="Archive article"
                  className="rounded-md p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
