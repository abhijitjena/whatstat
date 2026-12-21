/** Locale-aware formatting helpers (never hardcode date/number formats). */

const numberFmt = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const compactFmt = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatNumber(n: number): string {
  return numberFmt.format(n);
}

export function formatCompact(n: number): string {
  return compactFmt.format(n);
}

export function formatPercent(ratio: number, digits = 0): string {
  return new Intl.NumberFormat(undefined, {
    style: "percent",
    maximumFractionDigits: digits,
  }).format(ratio);
}

export function formatDuration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "No data";
  if (ms < 1000) return "<1s";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  if (h < 24) return rm === 0 ? `${h}h` : `${h}h ${rm}m`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh === 0 ? `${d}d` : `${d}d ${rh}h`;
}

/** Hour of day on an explicit 12-hour clock: 22 → "10 PM" (never a bare "22"). */
export function formatHour(hour: number): string {
  const parts = new Intl.DateTimeFormat(undefined, { hour: "numeric", hour12: true }).formatToParts(
    new Date(2020, 0, 1, hour, 0, 0),
  );
  return parts
    .map((p) => (p.type === "dayPeriod" ? p.value.toUpperCase() : p.value))
    .join("");
}

export function formatHourShort(hour: number): string {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", hourCycle: "h23" }).format(
    new Date(2020, 0, 1, hour, 0, 0),
  );
}

export function formatMonth(monthIndex: number, style: "short" | "long" = "short"): string {
  return new Intl.DateTimeFormat(undefined, { month: style }).format(
    new Date(2020, monthIndex, 1),
  );
}

export function formatWeekday(weekdayIndex: number, style: "short" | "long" = "short"): string {
  // weekdayIndex: 0 = Monday
  return new Intl.DateTimeFormat(undefined, { weekday: style }).format(
    new Date(2020, 0, 6 + weekdayIndex),
  );
}

export function formatDateKey(key: string, withYear = false): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(y, (m || 1) - 1, d || 1));
}

export function formatTimestamp(ts: number, opts?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(
    undefined,
    opts ?? { day: "numeric", month: "short", year: "numeric" },
  ).format(new Date(ts));
}

export function formatTime(ts: number): string {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(
    new Date(ts),
  );
}

export function formatRange(startTs: number, endTs: number): string {
  if (!startTs || !endTs) return "";
  return `${formatTimestamp(startTs)} to ${formatTimestamp(endTs)}`;
}

export function formatShare(ratio: number): string {
  return formatPercent(ratio, 1);
}
