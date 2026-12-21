import type {
  Chat,
  Connection,
  Expression,
  MediaBreakdown,
  MediaKind,
  Message,
  ParticipantStats,
  Rhythms,
  Totals,
  WrappedReport,
} from "../types";
import { PHRASES, STOPWORDS } from "./stopwords";
import { pickArchetype } from "./archetypes";

export interface AnalyzeOptions {
  year: number | "all";
  me: string | null;
  /** When true, `me` is ignored and the report is built as a spectator. */
  spectator?: boolean;
}

const DAY_MS = 86_400_000;
const REPLY_WINDOW_MS = 6 * 3_600_000;
const BURST_WINDOW_MS = 5 * 60_000;
const MAX_REPLY_WINDOW = 6 * 3_600_000;
/** Ranked "fastest / slowest replier" needs some substance: this share of messages and this many replies. */
export const MIN_REPLIER_SHARE = 0.05;
export const MIN_REPLIER_REPLIES = 3;
/** How many entries each Expression list in a Wrapped Report keeps. Mirrored in the privacy copy. */
export const TOP_WORD_LIMIT = 50;
export const TOP_PHRASE_LIMIT = 50;
export const TOP_EMOJI_LIMIT = 12;

/* ------------------------------------------------------------------ */
/* Text helpers                                                        */
/* ------------------------------------------------------------------ */

const graphemeSegmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("en", { granularity: "grapheme" })
    : null;

const wordSegmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("en", { granularity: "word" })
    : null;

function graphemes(s: string): string[] {
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(s), (x) => x.segment);
  }
  return Array.from(s);
}

const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u;

function isEmoji(g: string): boolean {
  return EMOJI_RE.test(g);
}

function countChars(s: string): number {
  return [...s].length;
}

function tokenize(text: string): string[] {
  // Normalise curly apostrophes so "it’s" matches the straight-quoted stopwords ("it's").
  const clean = text.replace(/https?:\/\/\S+/g, " ").replace(/[\u2018\u2019\u02BC]/g, "'");
  const out: string[] = [];
  if (wordSegmenter) {
    for (const seg of wordSegmenter.segment(clean)) {
      if (seg.isWordLike) out.push(seg.segment.toLowerCase());
    }
  } else {
    const m = clean.match(/[\p{L}\p{N}]+/gu);
    if (m) for (const w of m) out.push(w.toLowerCase());
  }
  return out;
}

/** WhatsApp annotation vocabulary ("image omitted", "This message was edited") — never chat content. */
const META_TOKENS: ReadonlySet<string> = new Set([
  "deleted",
  "omitted",
  "attached",
  "edited",
  "encrypted",
  "end-to-end",
]);

/** Shortest word that can appear in the word lists. */
const MIN_WORD_LENGTH = 3;

function isMeaningfulWord(w: string): boolean {
  if (w.length < MIN_WORD_LENGTH || w.length > 24) return false;
  if (/^\p{N}+$/u.test(w)) return false;
  if (META_TOKENS.has(w)) return false;
  return !STOPWORDS.has(w);
}

/* ---------- Chat-derived phrases ---------- */

/** Caps how many mined combos go through overlap pruning; enough for a top-50 list. */
const MAX_MINED_CANDIDATES = 500;

const CURATED_PHRASE_TOKENS: readonly string[][] = PHRASES.map((p) =>
  p.toLowerCase().split(/\s+/),
);

/**
 * A phrase-worthy combo needs at least one content word (so pure filler like
 * "hai na" is skipped), no bare numbers and no annotation vocabulary.
 */
function isPhraseGram(gram: readonly string[]): boolean {
  if (gram.some((t) => t.length < 2 || /^\p{N}+$/u.test(t))) return false;
  if (gram.some((t) => META_TOKENS.has(t))) return false;
  return gram.some((t) => !STOPWORDS.has(t));
}

/** Counts 2–3 word combos for every message; cheap and exact. */
function countNgrams(tokens: string[], counts: Map<string, number>): void {
  for (const n of [2, 3] as const) {
    for (let i = 0; i + n <= tokens.length; i++) {
      const gram = tokens.slice(i, i + n);
      if (!isPhraseGram(gram)) continue;
      const key = gram.join(" ");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
}

/**
 * Second pass: 4–5 word combos, but only where a 3-word core already repeats.
 * Any combo that occurs twice has a repeated core too, so nothing that would
 * make the threshold is lost — and one-off long tails never enter the map.
 */
function countLongNgrams(tokens: string[], counts: Map<string, number>): void {
  for (const n of [4, 5] as const) {
    for (let i = 0; i + n <= tokens.length; i++) {
      const gram = tokens.slice(i, i + n);
      if (!isPhraseGram(gram)) continue;
      const core = (n === 4 ? gram.slice(0, 3) : gram.slice(1, 4)).join(" ");
      if ((counts.get(core) ?? 0) < 2) continue;
      const key = gram.join(" ");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
}

function isContiguousRun(big: readonly string[], small: readonly string[]): boolean {
  if (small.length === 0 || small.length > big.length) return false;
  outer: for (let i = 0; i + small.length <= big.length; i++) {
    for (let j = 0; j < small.length; j++) {
      if (big[i + j] !== small[j]) continue outer;
    }
    return true;
  }
  return false;
}

function sharedTokens(a: readonly string[], b: readonly string[]): number {
  const seen = new Set(b);
  return new Set(a.filter((t) => seen.has(t))).size;
}

/**
 * Turns raw n-gram counts into a clean phrase list: drops fragments of curated
 * phrases, prefers the longest form when one combo contains another, and skips
 * combos that mostly overlap an already-picked phrase.
 */
function selectMinedPhrases(ngramCounts: Map<string, number>): Map<string, number> {
  const ranked = [...ngramCounts.entries()]
    .filter(([, count]) => count >= 2)
    .map(([phrase, count]) => ({ phrase, tokens: phrase.split(" "), count }))
    .filter(
      ({ tokens }) =>
        !CURATED_PHRASE_TOKENS.some(
          (curated) => isContiguousRun(tokens, curated) || isContiguousRun(curated, tokens),
        ),
    )
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.tokens.length - a.tokens.length ||
        (a.phrase < b.phrase ? -1 : a.phrase > b.phrase ? 1 : 0),
    )
    .slice(0, MAX_MINED_CANDIDATES);

  const picked: string[][] = [];
  const mined = new Map<string, number>();
  for (const cand of ranked) {
    const clashes = picked.some(
      (p) =>
        isContiguousRun(cand.tokens, p) ||
        isContiguousRun(p, cand.tokens) ||
        sharedTokens(cand.tokens, p) > cand.tokens.length / 2,
    );
    if (clashes) continue;
    picked.push(cand.tokens);
    mined.set(cand.phrase, cand.count);
  }
  return mined;
}

function extractEmojis(text: string): string[] {
  return graphemes(text).filter(isEmoji);
}

/** Trailing app annotations such as "This message was edited" attached to a message body. */
const EDIT_MARKER =
  /(?:^|\s)<?(?:this message was edited|message was edited|you edited this message|edited this message)>?[\s.!…]*$/i;

function stripEditMarker(text: string): string {
  return text.replace(EDIT_MARKER, "").trim();
}

/** Media placeholders can lead, trail or sit inside a caption, so match them anywhere. */
const MEDIA_PLACEHOLDER =
  /(?:<\s*)?(?:media omitted|(?:image|photo|video|audio|voice message|sticker|gif|document|contact card|location|poll) omitted)(?:\s*>)?/gi;

/** The human-written part of a message: text bodies and media captions. */
export function contentText(m: Message): string | null {
  const text = m.text.replace(/[\u00a0\u202f\u2007]/g, " ");
  if (m.kind === "text") return stripEditMarker(text) || null;
  if (m.kind === "media") {
    const stripped = text
      .replace(MEDIA_PLACEHOLDER, " ")
      .replace(/<\s*attached:\s*[^>]+>/gi, " ")
      .replace(/[A-Za-z0-9._-]+ \(file attached\)/gi, " ")
      .replace(/\blocation:\s*https?:\/\/\S+/gi, " ")
      .replace(/^\n+/, "")
      .trim();
    const clean = stripEditMarker(stripped);
    return clean || null;
  }
  return null;
}

const PHRASE_PATTERNS: { phrase: string; re: RegExp }[] = PHRASES.map((p) => {
  const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return { phrase: p, re: new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, "giu") };
});

function countPhrase(text: string, re: RegExp): number {
  const m = text.match(re);
  return m ? m.length : 0;
}

function dateKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function dateKeyUtcMs(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function median(sorted: number[]): number | null {
  if (sorted.length === 0) return null;
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/* ------------------------------------------------------------------ */
/* Analysis                                                            */
/* ------------------------------------------------------------------ */

interface SenderAcc {
  messages: number;
  words: number;
  chars: number;
  emojis: number;
  media: number;
  links: number;
  topEmoji: Map<string, number>;
  replyTimes: number[];
  sessionsStarted: number;
  bursts: number;
}

const emptyMedia = (): MediaBreakdown => ({
  image: 0,
  video: 0,
  audio: 0,
  sticker: 0,
  gif: 0,
  document: 0,
  contact: 0,
  location: 0,
  poll: 0,
});

/** Display label for the identity chosen when the exporter never sent a message. */
export const SPECTATOR_LABEL = "Spectator";

export function analyzeChat(chat: Chat, options: AnalyzeOptions): WrappedReport {
  const { year } = options;
  const spectator = options.spectator === true;
  const me = spectator ? null : options.me;
  const inWindow = (ts: number) => year === "all" || new Date(ts).getFullYear() === year;

  const windowed = chat.messages.filter((m) => inWindow(m.timestamp));
  const msgs = windowed.filter((m) => m.kind !== "system" && m.kind !== "meta");

  const acc = new Map<string, SenderAcc>();
  const ensure = (name: string): SenderAcc => {
    let a = acc.get(name);
    if (!a) {
      a = {
        messages: 0,
        words: 0,
        chars: 0,
        emojis: 0,
        media: 0,
        links: 0,
        topEmoji: new Map(),
        replyTimes: [],
        sessionsStarted: 0,
        bursts: 0,
      };
      acc.set(name, a);
    }
    return a;
  };

  const names: string[] = [...chat.participants];
  if (me && !names.includes(me)) names.push(me);
  for (const n of names) ensure(n);

  // Someone's name — typed in a message or @mentioned — is not a "word you wore out".
  const nameWords = new Set<string>();
  for (const n of names) {
    for (const t of tokenize(n)) {
      if (t.length >= MIN_WORD_LENGTH && !/^\p{N}+$/u.test(t)) nameWords.add(t);
    }
  }
  const isStoryWord = (w: string) => isMeaningfulWord(w) && !nameWords.has(w);

  const wordCounts = new Map<string, number>();
  const emojiCounts = new Map<string, number>();
  const phraseCounts = new Map<string, number>();
  const ngramCounts = new Map<string, number>();
  const byMonth = new Array<number>(12).fill(0);
  const byWeekday = new Array<number>(7).fill(0);
  const byHour = new Array<number>(24).fill(0);
  const heatmap = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const dayCounts = new Map<string, number>();

  let totalWords = 0;
  let totalChars = 0;
  let totalEmojis = 0;
  let totalLinks = 0;
  let longest: Totals["longestMessage"] = null;
  const mediaTotals = emptyMedia();

  for (const m of msgs) {
    if (m.sender === null) continue;
    const a = ensure(m.sender);
    a.messages++;
    a.links += m.links.length;
    totalLinks += m.links.length;

    const content = contentText(m);
    if (content !== null) {
      const tokens = tokenize(content);
      const words = tokens.filter(isStoryWord);
      const chars = countChars(content);
      const emojis = extractEmojis(content);

      a.words += words.length;
      a.chars += chars;
      a.emojis += emojis.length;
      totalWords += words.length;
      totalChars += chars;
      totalEmojis += emojis.length;

      for (const w of words) wordCounts.set(w, (wordCounts.get(w) ?? 0) + 1);
      for (const e of emojis) {
        emojiCounts.set(e, (emojiCounts.get(e) ?? 0) + 1);
        a.topEmoji.set(e, (a.topEmoji.get(e) ?? 0) + 1);
      }
      for (const p of PHRASE_PATTERNS) {
        const n = countPhrase(content, p.re);
        if (n > 0) phraseCounts.set(p.phrase, (phraseCounts.get(p.phrase) ?? 0) + n);
      }
      countNgrams(tokens, ngramCounts);

      if (!longest || chars > longest.chars) {
        longest = { chars, words: words.length, sender: m.sender };
      }
    }

    if (m.kind === "media" && m.mediaKind) {
      const k = m.mediaKind as keyof MediaBreakdown;
      if (k in mediaTotals) mediaTotals[k]++;
      a.media++;
    }

    const d = new Date(m.timestamp);
    const weekday = (d.getDay() + 6) % 7; // Monday = 0
    const hour = d.getHours();
    byMonth[d.getMonth()]++;
    byWeekday[weekday]++;
    byHour[hour]++;
    heatmap[weekday][hour]++;
    const dk = dateKey(m.timestamp);
    dayCounts.set(dk, (dayCounts.get(dk) ?? 0) + 1);
  }

  // Second pass: 4–5 word combos, gated on the 2–3 word counts gathered above.
  for (const m of msgs) {
    const content = contentText(m);
    if (content === null) continue;
    countLongNgrams(tokenize(content), ngramCounts);
  }

  /* ---------- Connection: replies, sessions, bursts ---------- */

  const initiatorCounts = new Map<string, number>();
  const allReplyTimes: number[] = [];
  let sessions = 0;
  let totalBursts = 0;
  let prevSender: string | null = null;
  let prevTs: number | null = null;

  for (const m of msgs) {
    if (m.sender === null) continue;
    const a = ensure(m.sender);
    if (prevTs === null || prevSender === null) {
      sessions++;
      a.sessionsStarted++;
      initiatorCounts.set(m.sender, (initiatorCounts.get(m.sender) ?? 0) + 1);
    } else {
      const gap = m.timestamp - prevTs;
      if (gap > REPLY_WINDOW_MS) {
        sessions++;
        a.sessionsStarted++;
        initiatorCounts.set(m.sender, (initiatorCounts.get(m.sender) ?? 0) + 1);
      } else if (m.sender !== prevSender && gap >= 0 && gap <= MAX_REPLY_WINDOW) {
        a.replyTimes.push(gap);
        allReplyTimes.push(gap);
      } else if (m.sender === prevSender && gap <= BURST_WINDOW_MS) {
        a.bursts++;
        totalBursts++;
      }
    }
    prevSender = m.sender;
    prevTs = m.timestamp;
  }

  /* ---------- Totals ---------- */

  const messageCount = msgs.length;
  const sentCount = me ? (acc.get(me)?.messages ?? 0) : 0;
  const receivedCount = me ? messageCount - sentCount : messageCount;
  const activeDays = dayCounts.size;

  const totals: Totals = {
    messages: messageCount,
    sent: sentCount,
    received: receivedCount,
    words: totalWords,
    chars: totalChars,
    avgMessageLength: messageCount > 0 ? Math.round(totalChars / messageCount) : 0,
    avgWordsPerMessage: messageCount > 0 ? Math.round((totalWords / messageCount) * 10) / 10 : 0,
    longestMessage: longest,
    activeDays,
    avgMessagesPerActiveDay: activeDays > 0 ? Math.round(messageCount / activeDays) : 0,
    emojis: totalEmojis,
    links: totalLinks,
  };

  /* ---------- Rhythms ---------- */

  const maxIndex = (arr: number[]): number => {
    let idx = -1;
    let best = 0;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] > best) {
        best = arr[i];
        idx = i;
      }
    }
    return idx;
  };

  let busiestDay: Rhythms["busiestDay"] = null;
  for (const [date, count] of dayCounts) {
    if (!busiestDay || count > busiestDay.count || (count === busiestDay.count && date < busiestDay.date)) {
      busiestDay = { date, count };
    }
  }

  const bmIdx = maxIndex(byMonth);
  const busiestMonth = bmIdx >= 0 ? { month: bmIdx, count: byMonth[bmIdx] } : null;
  const bhIdx = maxIndex(byHour);
  const busiestHour = bhIdx >= 0 ? { hour: bhIdx, count: byHour[bhIdx] } : null;

  const activeDates = [...dayCounts.keys()].sort();
  let longestStreak: Rhythms["longestStreak"] = null;
  if (activeDates.length > 0) {
    let bestStart = activeDates[0];
    let bestEnd = activeDates[0];
    let bestLen = 1;
    let curStart = activeDates[0];
    let curLen = 1;
    for (let i = 1; i < activeDates.length; i++) {
      const diffDays = Math.round(
        (dateKeyUtcMs(activeDates[i]) - dateKeyUtcMs(activeDates[i - 1])) / DAY_MS,
      );
      if (diffDays === 1) {
        curLen++;
      } else {
        curStart = activeDates[i];
        curLen = 1;
      }
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
        bestEnd = activeDates[i];
      }
    }
    longestStreak = { days: bestLen, start: bestStart, end: bestEnd };
  }

  let longestSilence: Rhythms["longestSilence"] = null;
  let maxGap = 0;
  for (let i = 1; i < msgs.length; i++) {
    const gap = msgs[i].timestamp - msgs[i - 1].timestamp;
    if (gap > maxGap) maxGap = gap;
  }
  if (maxGap >= DAY_MS) {
    for (let i = 1; i < msgs.length; i++) {
      const gap = msgs[i].timestamp - msgs[i - 1].timestamp;
      if (gap === maxGap) {
        longestSilence = {
          days: Math.floor(gap / DAY_MS),
          start: dateKey(msgs[i - 1].timestamp),
          end: dateKey(msgs[i].timestamp),
        };
        break;
      }
    }
  }

  const hourSum = (hours: number[]) => hours.reduce((s, h) => s + byHour[h], 0);
  const nightShare = messageCount > 0 ? hourSum([22, 23, 0, 1, 2, 3, 4]) / messageCount : 0;
  const morningShare = messageCount > 0 ? hourSum([5, 6, 7, 8]) / messageCount : 0;
  const weekendShare =
    messageCount > 0 ? (byWeekday[5] + byWeekday[6]) / messageCount : 0;

  const firstReal = msgs[0] ?? null;
  const lastReal = msgs[msgs.length - 1] ?? null;

  const rhythms: Rhythms = {
    byMonth,
    byWeekday,
    byHour,
    heatmap,
    busiestDay,
    busiestMonth,
    busiestHour,
    longestStreak,
    longestSilence,
    firstMessage: firstReal ? { timestamp: firstReal.timestamp, sender: firstReal.sender } : null,
    lastMessage: lastReal ? { timestamp: lastReal.timestamp, sender: lastReal.sender } : null,
    nightShare,
    morningShare,
    weekendShare,
  };

  /* ---------- Expression ---------- */

  const topFromMap = <T extends string>(
    map: Map<T, number>,
    limit: number,
  ): { key: T; count: number }[] =>
    [...map.entries()]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
      .slice(0, limit)
      .map(([key, count]) => ({ key, count }));

  const mergedPhrases = new Map(phraseCounts);
  for (const [phrase, count] of selectMinedPhrases(ngramCounts)) {
    mergedPhrases.set(phrase, count);
  }

  const expression: Expression = {
    topWords: topFromMap(wordCounts, TOP_WORD_LIMIT).map(({ key, count }) => ({ word: key, count })),
    topEmojis: topFromMap(emojiCounts, TOP_EMOJI_LIMIT).map(({ key, count }) => ({
      emoji: key,
      count,
    })),
    topPhrases: topFromMap(mergedPhrases, TOP_PHRASE_LIMIT)
      .filter(({ count }) => count >= 2)
      .map(({ key, count }) => ({ phrase: key, count })),
  };

  /* ---------- Participants ---------- */

  const sortedReply = (arr: number[]) => arr.slice().sort((a, b) => a - b);

  const participantStats: ParticipantStats[] = names
    .map((name) => {
      const a = ensure(name);
      const times = sortedReply(a.replyTimes);
      return {
        name,
        messages: a.messages,
        share: messageCount > 0 ? a.messages / messageCount : 0,
        words: a.words,
        avgWords: a.messages > 0 ? Math.round((a.words / a.messages) * 10) / 10 : 0,
        emojis: a.emojis,
        emojiRate: a.messages > 0 ? Math.round((a.emojis / a.messages) * 100) / 100 : 0,
        media: a.media,
        links: a.links,
        topEmoji: topFromMap(a.topEmoji, 1).map(({ key, count }) => ({ emoji: key, count }))[0] ?? null,
        medianReplyMs: median(times),
        sessionsStarted: a.sessionsStarted,
        bursts: a.bursts,
      };
    })
    .sort((a, b) => b.messages - a.messages || (a.name < b.name ? -1 : 1));

  /* ---------- Connection ---------- */

  // Fastest / slowest replier only rank people with a real presence in the chat:
  // at least MIN_REPLIER_SHARE of its messages and MIN_REPLIER_REPLIES reply samples.
  const replyMedians = participantStats
    .filter(
      (p) =>
        p.medianReplyMs !== null &&
        p.share >= MIN_REPLIER_SHARE &&
        (acc.get(p.name)?.replyTimes.length ?? 0) >= MIN_REPLIER_REPLIES,
    )
    .sort((a, b) => (a.medianReplyMs as number) - (b.medianReplyMs as number));

  const allRepliesSorted = sortedReply(allReplyTimes);
  const connection: Connection = {
    medianReplyMs: median(allRepliesSorted),
    avgReplyMs:
      allRepliesSorted.length > 0
        ? Math.round(allRepliesSorted.reduce((s, v) => s + v, 0) / allRepliesSorted.length)
        : null,
    myMedianReplyMs: me ? (participantStats.find((p) => p.name === me)?.medianReplyMs ?? null) : null,
    fastestReplier:
      replyMedians.length > 0
        ? { name: replyMedians[0].name, medianMs: replyMedians[0].medianReplyMs as number }
        : null,
    slowestReplier:
      replyMedians.length > 1
        ? {
            name: replyMedians[replyMedians.length - 1].name,
            medianMs: replyMedians[replyMedians.length - 1].medianReplyMs as number,
          }
        : null,
    sessions,
    initiators: [...initiatorCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1)),
    bursts: totalBursts,
  };

  /* ---------- Archetype ---------- */

  const emojiRate = messageCount > 0 ? totalEmojis / messageCount : 0;
  const topParticipantShare = participantStats[0]?.share ?? 0;
  const archetype = pickArchetype({
    totals,
    rhythms,
    connection,
    expression,
    media: mediaTotals,
    messages: messageCount,
    isGroup: chat.isGroup,
    isSpectator: spectator,
    topParticipantShare,
    emojiRate,
    mediaRate: (kind) => (messageCount > 0 ? mediaTotals[kind] / messageCount : 0),
  });

  const startTs = msgs.length > 0 ? msgs[0].timestamp : (windowed[0]?.timestamp ?? 0);
  const endTs =
    msgs.length > 0 ? msgs[msgs.length - 1].timestamp : (windowed[windowed.length - 1]?.timestamp ?? 0);

  return {
    version: 1,
    chatKey: chat.key,
    title: chat.title,
    platform: chat.platform,
    year,
    me,
    ...(spectator ? { spectator: true } : {}),
    isGroup: chat.isGroup,
    participants: participantStats,
    totals,
    rhythms,
    expression,
    connection,
    media: mediaTotals,
    archetype,
    period: { startTs, endTs, days: activeDays },
  };
}

export function yearsAvailable(chat: Chat): number[] {
  return chat.years;
}

export function guessMe(chat: Chat, title: string): string | null {
  const ps = chat.participants;
  if (ps.length === 0) return null;
  if (ps.includes("You")) return "You";
  if (ps.length === 1) return ps[0];

  // In a 1:1 chat the title is usually the other person's name; pick the other sender.
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const t = norm(title);
  if (t) {
    const inTitle = ps.filter((p) => {
      const n = norm(p);
      return n.length > 0 && (t.includes(n) || n.includes(t));
    });
    if (inTitle.length === 1 && ps.length === 2) {
      return ps.find((p) => p !== inTitle[0]) ?? null;
    }
    if (inTitle.length === 0 && ps.length === 2 && chat.isGroup === false) {
      // Ambiguous: fall through to first participant.
    }
  }
  return ps[0];
}
