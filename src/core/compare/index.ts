import type { WrappedReport } from "../types";

/**
 * Compare module — pure functions that turn saved Wrapped Reports into
 * library-wide overviews and side-by-side comparisons.
 */

export type RowFormat = "count" | "ms" | "words" | "days";
export type Preference = "higher" | "lower" | "neutral";

export interface CompareRow {
  id: string;
  label: string;
  a: number | null;
  b: number | null;
  format: RowFormat;
  prefer: Preference;
}

export interface TwoChatComparison {
  aLabel: string;
  bLabel: string;
  rows: CompareRow[];
  winner: "a" | "b" | "tie";
}

export function mediaTotal(report: WrappedReport): number {
  const m = report.media;
  return (
    m.image + m.video + m.audio + m.sticker + m.gif + m.document + m.contact + m.location + m.poll
  );
}

function reportLabel(r: WrappedReport): string {
  return `${r.title}, ${r.year === "all" ? "All time" : r.year}`;
}

const ROW_DEFS: {
  id: string;
  label: string;
  format: RowFormat;
  prefer: Preference;
  get: (r: WrappedReport) => number | null;
}[] = [
  { id: "messages", label: "Messages", format: "count", prefer: "higher", get: (r) => r.totals.messages },
  { id: "activeDays", label: "Active days", format: "days", prefer: "higher", get: (r) => r.totals.activeDays },
  {
    id: "avgWords",
    label: "Avg words / message",
    format: "words",
    prefer: "neutral",
    get: (r) => r.totals.avgWordsPerMessage,
  },
  { id: "emojis", label: "Emojis", format: "count", prefer: "higher", get: (r) => r.totals.emojis },
  { id: "media", label: "Media sent", format: "count", prefer: "higher", get: (r) => mediaTotal(r) },
  { id: "links", label: "Links shared", format: "count", prefer: "higher", get: (r) => r.totals.links },
  {
    id: "reply",
    label: "Median reply time",
    format: "ms",
    prefer: "lower",
    get: (r) => r.connection.medianReplyMs,
  },
  {
    id: "streak",
    label: "Longest streak",
    format: "days",
    prefer: "higher",
    get: (r) => r.rhythms.longestStreak?.days ?? 0,
  },
];

export function compareTwo(a: WrappedReport, b: WrappedReport): TwoChatComparison {
  const rows: CompareRow[] = ROW_DEFS.map((def) => ({
    id: def.id,
    label: def.label,
    a: def.get(a),
    b: def.get(b),
    format: def.format,
    prefer: def.prefer,
  }));
  const winner =
    a.totals.messages === b.totals.messages
      ? "tie"
      : a.totals.messages > b.totals.messages
        ? "a"
        : "b";
  return { aLabel: reportLabel(a), bLabel: reportLabel(b), rows, winner };
}

export interface YearRow extends CompareRow {
  from: number | null;
  to: number | null;
  deltaPct: number | null;
  deltaAbs: number | null;
}

export interface YearComparison {
  chatKey: string;
  title: string;
  from: number | "all";
  to: number | "all";
  rows: YearRow[];
}

export function compareYears(prev: WrappedReport, next: WrappedReport): YearComparison {
  const rows: YearRow[] = ROW_DEFS.map((def) => {
    const from = def.get(prev);
    const to = def.get(next);
    const deltaAbs = from !== null && to !== null ? to - from : null;
    const deltaPct =
      from !== null && to !== null && from > 0 ? (to - from) / from : null;
    return {
      id: def.id,
      label: def.label,
      a: from,
      b: to,
      from,
      to,
      format: def.format,
      prefer: def.prefer,
      deltaAbs,
      deltaPct,
    };
  });
  return {
    chatKey: next.chatKey,
    title: next.title,
    from: prev.year,
    to: next.year,
    rows,
  };
}

export interface LibraryOverview {
  reportCount: number;
  chatCount: number;
  totalMessages: number;
  totalEmojis: number;
  totalMedia: number;
  totalActiveDays: number;
  years: number[];
  topEmojis: { emoji: string; count: number }[];
  topWords: { word: string; count: number }[];
  byHour: number[];
  mostActive: { label: string; messages: number; share: number }[];
}

export function libraryOverview(reports: WrappedReport[]): LibraryOverview | null {
  if (reports.length === 0) return null;
  let totalMessages = 0;
  let totalEmojis = 0;
  let totalMedia = 0;
  const emojiMap = new Map<string, number>();
  const wordMap = new Map<string, number>();
  const byHour = new Array<number>(24).fill(0);
  const chatKeys = new Set<string>();
  const years = new Set<number>();

  for (const r of reports) {
    totalMessages += r.totals.messages;
    totalEmojis += r.totals.emojis;
    totalMedia += mediaTotal(r);
    chatKeys.add(r.chatKey);
    if (typeof r.year === "number") years.add(r.year);
    for (const e of r.expression.topEmojis) {
      emojiMap.set(e.emoji, (emojiMap.get(e.emoji) ?? 0) + e.count);
    }
    for (const w of r.expression.topWords) {
      wordMap.set(w.word, (wordMap.get(w.word) ?? 0) + w.count);
    }
    for (let h = 0; h < 24; h++) byHour[h] += r.rhythms.byHour[h] ?? 0;
  }

  const top = <T extends string>(map: Map<T, number>, n: number) =>
    [...map.entries()]
      .sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))
      .slice(0, n)
      .map(([key, count]) => ({ key, count }));

  const mostActive = reports
    .slice()
    .sort((x, y) => y.totals.messages - x.totals.messages)
    .slice(0, 5)
    .map((r) => ({
      label: reportLabel(r),
      messages: r.totals.messages,
      share: totalMessages > 0 ? r.totals.messages / totalMessages : 0,
    }));

  return {
    reportCount: reports.length,
    chatCount: chatKeys.size,
    totalMessages,
    totalEmojis,
    totalMedia,
    totalActiveDays: reports.reduce((s, r) => s + r.totals.activeDays, 0),
    years: [...years].sort(),
    topEmojis: top(emojiMap, 10).map(({ key, count }) => ({ emoji: key, count })),
    topWords: top(wordMap, 12).map(({ key, count }) => ({ word: key, count })),
    byHour,
    mostActive,
  };
}

export function groupByChat(reports: WrappedReport[]): Map<string, WrappedReport[]> {
  const map = new Map<string, WrappedReport[]>();
  for (const r of reports) {
    const arr = map.get(r.chatKey) ?? [];
    arr.push(r);
    map.set(r.chatKey, arr);
  }
  for (const arr of map.values()) {
    arr.sort((a, b) => yearNumber(a) - yearNumber(b));
  }
  return map;
}

function yearNumber(r: WrappedReport): number {
  return typeof r.year === "number" ? r.year : 9999;
}
