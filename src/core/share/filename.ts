/**
 * Export file names for share cards. Kept in core (no DOM) so the naming rules
 * are unit-tested directly; the browser download layer only receives the string.
 */

/** Longest chat-name segment kept in a file name (code points, so surrogate pairs stay whole). */
export const MAX_CHAT_NAME_LENGTH = 48;

/**
 * Lowercases text and collapses anything that is not a Unicode letter, digit
 * or combining mark into one dash. Marks stay: scripts like Devanagari carry
 * their vowel signs in `\p{M}`, so stripping them would split "परिवार" apart.
 * Variation selectors and joiners are dropped first so emoji leave nothing
 * behind, and a segment with no letter or digit at all becomes empty.
 */
function sanitizeSegment(text: string, maxLength?: number): string {
  const cleaned = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200D\uFE0E\uFE0F]/g, "")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  if (!/[\p{L}\p{N}]/u.test(cleaned)) return "";
  if (maxLength === undefined) return cleaned;
  const chars = Array.from(cleaned);
  if (chars.length <= maxLength) return cleaned;
  return chars.slice(0, maxLength).join("").replace(/-+$/g, "");
}

/** Joins parts into a filesystem-safe, dash-separated stem (e.g. "whatstat-riya-2025"). */
export function safeFileName(parts: string[]): string {
  const joined = parts
    .map((part) => sanitizeSegment(part))
    .filter(Boolean)
    .join("-");
  return joined || "whatstat";
}

export interface ShareCardFileNameParts {
  /** Chat name shown on the cards (report.title). */
  title: string;
  /** Year window of the Wrapped, or "all" for All time. */
  year: number | "all";
  /** Story card id, e.g. "rhythm". */
  card: string;
  /** Format file suffix, e.g. SHARE_SIZES[format].file ("story" | "square" | "poster"). */
  format: string;
}

/**
 * whatstat-<chat>-<year>-<card>-<format>.png — for example
 * "whatstat-riya-2025-rhythm-story.png" or "whatstat-the-crew-all-time-cover-poster.png".
 * The chat name and year keep downloads identifiable when several chats (or
 * several years of one chat) are exported together.
 */
export function shareCardFileName({ title, year, card, format }: ShareCardFileNameParts): string {
  const yearLabel = year === "all" ? "all-time" : String(year);
  return `${safeFileName([
    "whatstat",
    sanitizeSegment(title, MAX_CHAT_NAME_LENGTH) || "chat",
    yearLabel,
    card,
    format,
  ])}.png`;
}
