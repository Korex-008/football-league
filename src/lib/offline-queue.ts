"use client";

/**
 * Offline Supporter Queue
 * -----------------------
 * STRICT SECURITY BOUNDARY:
 * Queues ONLY safe, non-sensitive public supporter actions (MOTM vote & non-betting match prediction).
 * NEVER queues scores, match events, lineups, player registrations, transfers, or any authenticated admin/coach action.
 */

export type SafeSupporterActionType = "motm_vote" | "prediction";

export interface QueuedSupporterAction {
  id: string;
  type: SafeSupporterActionType;
  matchId: number;
  targetKey: string;
  voterFingerprint: string;
  createdAt: string;
}

const QUEUE_KEY = "ufl_offline_supporter_queue_v1";
const FINGERPRINT_KEY = "ufl_supporter_device_id_v1";
const FAV_TEAM_KEY = "ufl_favourite_team_slug_v1";
const REMINDERS_KEY = "ufl_match_reminders_v1";

export function getSupporterFingerprint(): string {
  if (typeof window === "undefined") return "server";
  let id = window.localStorage.getItem(FINGERPRINT_KEY);
  if (!id) {
    const arr = new Uint8Array(12);
    window.crypto.getRandomValues(arr);
    id = Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
    window.localStorage.setItem(FINGERPRINT_KEY, id);
  }
  return id;
}

export function getQueuedActions(): QueuedSupporterAction[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QueuedSupporterAction =>
        item &&
        (item.type === "motm_vote" || item.type === "prediction") &&
        typeof item.matchId === "number" &&
        typeof item.targetKey === "string"
    );
  } catch {
    return [];
  }
}

export function enqueueSupporterAction(
  action: Omit<QueuedSupporterAction, "id" | "createdAt">
): QueuedSupporterAction[] {
  const existing = getQueuedActions().filter(
    (a) => !(a.type === action.type && a.matchId === action.matchId)
  );
  const next: QueuedSupporterAction[] = [
    ...existing,
    {
      ...action,
      id: `${action.type}-${action.matchId}-${Date.now()}`,
      createdAt: new Date().toISOString(),
    },
  ];
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent("ufl:queue-changed", { detail: { count: next.length } }));
  return next;
}

export async function flushSupporterQueue(): Promise<{ synced: number; remaining: number }> {
  if (typeof window === "undefined" || !navigator.onLine) {
    return { synced: 0, remaining: getQueuedActions().length };
  }
  const items = getQueuedActions();
  if (items.length === 0) return { synced: 0, remaining: 0 };

  const failed: QueuedSupporterAction[] = [];
  let synced = 0;

  for (const item of items) {
    try {
      const res = await fetch("/api/public/supporters/interact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: item.type,
          matchId: item.matchId,
          targetKey: item.targetKey,
          voterFingerprint: item.voterFingerprint,
        }),
      });
      if (res.ok || res.status === 409 || res.status === 400) {
        // 409/400 means server rejected duplicate or invalid action — do not retry forever
        if (res.ok) synced += 1;
      } else {
        failed.push(item);
      }
    } catch {
      failed.push(item);
    }
  }

  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(failed));
  window.dispatchEvent(new CustomEvent("ufl:queue-changed", { detail: { count: failed.length } }));
  return { synced, remaining: failed.length };
}

export function getFavouriteTeamSlug(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(FAV_TEAM_KEY);
}

export function setFavouriteTeamSlug(slug: string | null): void {
  if (typeof window === "undefined") return;
  if (!slug) {
    window.localStorage.removeItem(FAV_TEAM_KEY);
  } else {
    window.localStorage.setItem(FAV_TEAM_KEY, slug);
  }
  window.dispatchEvent(new CustomEvent("ufl:favourite-changed", { detail: { slug } }));
}

export interface StoredMatchReminder {
  matchId: number;
  label: string;
  kickoffAt: string;
  venue: string;
}

export function getMatchReminders(): StoredMatchReminder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(REMINDERS_KEY);
    return raw ? (JSON.parse(raw) as StoredMatchReminder[]) : [];
  } catch {
    return [];
  }
}

export function toggleMatchReminder(reminder: StoredMatchReminder): {
  saved: boolean;
  all: StoredMatchReminder[];
} {
  const current = getMatchReminders();
  const exists = current.some((r) => r.matchId === reminder.matchId);
  const next = exists
    ? current.filter((r) => r.matchId !== reminder.matchId)
    : [...current, reminder];
  window.localStorage.setItem(REMINDERS_KEY, JSON.stringify(next));
  return { saved: !exists, all: next };
}
