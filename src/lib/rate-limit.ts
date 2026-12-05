interface RateEntry {
  timestamps: number[];
}

const globalForRate = globalThis as typeof globalThis & {
  __uflRateLimiter?: Map<string, RateEntry>;
};

const store = globalForRate.__uflRateLimiter ?? new Map<string, RateEntry>();
if (!globalForRate.__uflRateLimiter) {
  globalForRate.__uflRateLimiter = store;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const windowStart = now - windowMs;

  const entry = store.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => t > windowStart);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(key, entry);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  entry.timestamps.push(now);
  store.set(key, entry);

  // Prevent unbounded growth
  if (store.size > 5000) {
    for (const [k, v] of store.entries()) {
      if (v.timestamps.length === 0 || v.timestamps[v.timestamps.length - 1] < windowStart) {
        store.delete(k);
      }
    }
  }

  return { allowed: true, remaining: Math.max(0, limit - entry.timestamps.length), retryAfterSeconds: 0 };
}
