/** Small helpers for drawing team-coloured cards that stay readable. */

export function safeHex(hex: string | null | undefined, fallback = "#0F766E"): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex ?? "") ? (hex as string) : fallback;
}

function rgb(hex: string): [number, number, number] {
  const h = safeHex(hex).slice(1);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function darken(hex: string, factor = 0.6): string {
  const [r, g, b] = rgb(hex).map((c) => Math.round(c * factor));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** White text on dark colours, near-black text on light ones. */
export function readableInk(hex: string): string {
  const [r, g, b] = rgb(hex);
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.62 ? "#0b1020" : "#ffffff";
}
