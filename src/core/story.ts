import { SPECTATOR_LABEL } from "./analysis";
import type { Archetype, WrappedReport } from "./types";
import {
  formatDateKey,
  formatDuration,
  formatHour,
  formatHourShort,
  formatMonth,
  formatNumber,
  formatPercent,
  formatRange,
} from "./format";

export type CardKind =
  | "cover"
  | "stat"
  | "split"
  | "grid"
  | "bars"
  | "words"
  | "emojis"
  | "archetype"
  | "outro";

/** Fill roles from the Afterglow theme. The canvas renderer mirrors these pairs. */
export type SkinName = "solar" | "acid" | "ink" | "bone";

/** A soft radial light painted over a skin's base fill. Coordinates are 0..1 of the card. */
export interface SkinGlow {
  x: number;
  y: number;
  rx: number;
  ry: number;
  color: string;
  alpha: number;
}

export interface Skin {
  /** Solid fallback fill. */
  bg: string;
  /** Evenly spaced gradient stops; omit for flat fills. */
  gradient?: readonly string[];
  /** Decorative glows layered over the base fill, mirroring the CSS `.skin-*` gradients. */
  glows?: readonly SkinGlow[];
  ink: string;
  tagBg: string;
  tagInk: string;
  bar: string;
}

/** sRGB mirrors of the OKLCH tokens in src/app/tokens.css, used by Canvas 2D. */
export const SHARE_PALETTE = {
  ground: "#060307",
  deep: "#09060A",
  surface: "#130D15",
  well: "#1E141F",
  inkCardTop: "#1B131C",
  inkCardBottom: "#070508",
  bone: "#F4F2EA",
  boneDim: "#D1C7D3",
  muted: "#B4A5B7",
  ember: "#FF663C",
  magenta: "#E829E1",
  acid: "#D5E500",
  amber: "#FFA900",
  dawnTop: "#F8F5EA",
  dawnMid: "#FFD8B5",
  dawnLow: "#FFBBE1",
} as const;

export const SKINS: Record<SkinName, Skin> = {
  solar: {
    bg: SHARE_PALETTE.ember,
    gradient: [SHARE_PALETTE.ember, SHARE_PALETTE.magenta],
    glows: [
      { x: 0.1, y: 0.04, rx: 0.7, ry: 0.48, color: SHARE_PALETTE.bone, alpha: 0.34 },
      { x: 0.06, y: 0.98, rx: 0.88, ry: 0.6, color: SHARE_PALETTE.amber, alpha: 0.46 },
    ],
    ink: SHARE_PALETTE.deep,
    tagBg: SHARE_PALETTE.deep,
    tagInk: SHARE_PALETTE.bone,
    bar: SHARE_PALETTE.acid,
  },
  acid: {
    bg: SHARE_PALETTE.acid,
    gradient: [SHARE_PALETTE.acid, SHARE_PALETTE.amber],
    glows: [
      { x: 0.14, y: 0.04, rx: 0.72, ry: 0.46, color: SHARE_PALETTE.bone, alpha: 0.42 },
      { x: 0.96, y: 0.98, rx: 0.82, ry: 0.58, color: SHARE_PALETTE.magenta, alpha: 0.34 },
    ],
    ink: SHARE_PALETTE.deep,
    tagBg: SHARE_PALETTE.deep,
    tagInk: SHARE_PALETTE.bone,
    bar: SHARE_PALETTE.deep,
  },
  ink: {
    bg: SHARE_PALETTE.inkCardTop,
    gradient: [SHARE_PALETTE.inkCardTop, SHARE_PALETTE.inkCardBottom],
    glows: [
      { x: 0.06, y: 0.06, rx: 0.78, ry: 0.56, color: SHARE_PALETTE.ember, alpha: 0.38 },
      { x: 0.98, y: 0.58, rx: 0.7, ry: 0.62, color: SHARE_PALETTE.magenta, alpha: 0.34 },
      { x: 0.18, y: 1.02, rx: 0.6, ry: 0.42, color: SHARE_PALETTE.acid, alpha: 0.18 },
    ],
    ink: SHARE_PALETTE.bone,
    tagBg: SHARE_PALETTE.acid,
    tagInk: SHARE_PALETTE.deep,
    bar: SHARE_PALETTE.acid,
  },
  bone: {
    bg: SHARE_PALETTE.bone,
    gradient: [SHARE_PALETTE.dawnTop, SHARE_PALETTE.dawnMid, SHARE_PALETTE.dawnLow],
    glows: [
      { x: 0.08, y: 0.04, rx: 0.74, ry: 0.5, color: SHARE_PALETTE.amber, alpha: 0.5 },
      { x: 0.96, y: 0.98, rx: 0.74, ry: 0.56, color: SHARE_PALETTE.magenta, alpha: 0.4 },
    ],
    ink: SHARE_PALETTE.deep,
    tagBg: SHARE_PALETTE.deep,
    tagInk: SHARE_PALETTE.acid,
    bar: SHARE_PALETTE.ember,
  },
};

/** How many picked words fit on the "Words you wore out" story card. */
export const STORY_WORD_LIMIT = 6;

export interface StoryCard {
  id: string;
  kind: CardKind;
  label?: string;
  title: string;
  subtitle?: string;
  caption?: string;
  big?: string;
  unit?: string;
  a?: { label: string; value: string; share?: number };
  b?: { label: string; value: string; share?: number };
  items?: { label: string; value: number; display?: string; highlight?: boolean }[];
  grid?: { label: string; value: string; hint?: string }[];
  emojis?: { emoji: string; count: number }[];
  words?: { word: string; count: number }[];
  archetype?: Archetype;
  skin: SkinName;
}

const ARCHETYPE_SKIN: Record<string, SkinName> = {
  "night-owl": "ink",
  "early-bird": "acid",
  "voice-virtuoso": "solar",
  "sticker-artist": "solar",
  "photo-dumper": "bone",
  // Legacy id kept so Wrapped Reports saved before the rename still get the same skin.
  photographer: "bone",
  "emoji-engine": "acid",
  novelist: "bone",
  minimalist: "bone",
  "conversation-starter": "acid",
  "instant-replier": "solar",
  "slow-burn": "ink",
  "link-curator": "ink",
  "group-chatterbox": "acid",
  "all-rounder": "solar",
  spectator: "ink",
};

export function themeFor(id: string): SkinName {
  return ARCHETYPE_SKIN[id] ?? "solar";
}

export function skinOf(name: SkinName): Skin {
  return SKINS[name];
}

const MEDIA_LABELS: [keyof WrappedReport["media"], string][] = [
  ["image", "Images"],
  ["video", "Videos"],
  ["audio", "Voice notes"],
  ["sticker", "Stickers"],
  ["gif", "GIFs"],
  ["document", "Documents"],
  ["contact", "Contacts"],
  ["location", "Locations"],
  ["poll", "Polls"],
];

export function buildStoryCards(report: WrappedReport): StoryCard[] {
  const cards: StoryCard[] = [];
  const { totals, rhythms, expression, connection, media, archetype } = report;
  const base = themeFor(archetype.id);
  const yearLabel = report.year === "all" ? "All time" : String(report.year);
  const spectator = report.spectator === true;
  const meStats = report.me
    ? (report.participants.find((p) => p.name === report.me) ?? null)
    : null;

  cards.push({
    id: "cover",
    kind: "cover",
    label: `WhatsApp Wrapped ${yearLabel}`,
    title: report.title,
    big: formatNumber(totals.messages),
    unit: totals.messages === 1 ? "message" : "messages",
    subtitle: formatRange(report.period.startTs, report.period.endTs),
    caption:
      totals.activeDays > 0
        ? `${formatNumber(totals.activeDays)} active days. About ${formatNumber(
            totals.avgMessagesPerActiveDay,
          )} messages a day.`
        : undefined,
    skin: base,
  });

  if (spectator) {
    const otherLabel = report.isGroup ? "Everyone else" : (report.participants[0]?.name ?? "Them");
    cards.push({
      id: "balance",
      kind: "split",
      label: "The balance",
      title: "You watched from the sidelines",
      a: { label: SPECTATOR_LABEL, value: "0", share: 0 },
      b: { label: otherLabel, value: formatNumber(totals.messages), share: 1 },
      caption: `You didn’t send a message in this window — all ${formatNumber(
        totals.messages,
      )} came from ${otherLabel}.`,
      skin: "solar",
    });
  } else if (report.me) {
    const otherLabel = report.isGroup
      ? "Everyone else"
      : (report.participants.find((p) => p.name !== report.me)?.name ?? "Them");
    const sentShare = totals.messages > 0 ? totals.sent / totals.messages : 0;
    cards.push({
      id: "balance",
      kind: "split",
      label: "The balance",
      title: totals.sent >= totals.received ? "You had the most to say" : "They had the most to say",
      a: { label: "You", value: formatNumber(totals.sent), share: sentShare },
      b: { label: otherLabel, value: formatNumber(totals.received), share: 1 - sentShare },
      caption: `You sent ${formatPercent(sentShare)} of every message in this chat.`,
      skin: "solar",
    });
  } else {
    cards.push({
      id: "volume",
      kind: "stat",
      label: "Volume",
      title: "Messages exchanged",
      big: formatNumber(totals.messages),
      unit: "messages",
      caption: `Across ${formatNumber(totals.activeDays)} active days.`,
      skin: "solar",
    });
  }

  cards.push({
    id: "rhythm",
    kind: "grid",
    label: "Rhythm",
    title: spectator ? "The chat’s texting clock" : "Your texting clock",
    grid: [
      { label: "Peak hour", value: rhythms.busiestHour ? formatHour(rhythms.busiestHour.hour) : "Not enough data" },
      { label: "After dark", value: formatPercent(rhythms.nightShare) },
      {
        label: "Busiest month",
        value: rhythms.busiestMonth ? formatMonth(rhythms.busiestMonth.month, "long") : "Not enough data",
      },
      {
        label: "Longest streak",
        value: rhythms.longestStreak ? `${formatNumber(rhythms.longestStreak.days)} days` : "Not enough data",
      },
    ],
    caption: rhythms.busiestDay
      ? `Loudest day: ${formatDateKey(rhythms.busiestDay.date)} with ${formatNumber(
          rhythms.busiestDay.count,
        )} messages.`
      : undefined,
    skin: "bone",
  });

  if (totals.messages > 0) {
    cards.push({
      id: "hours",
      kind: "bars",
      label: "Rhythm",
      title: "Hour by hour",
      subtitle: rhythms.busiestHour
        ? `The ${formatHour(rhythms.busiestHour.hour)} rush is real.`
        : undefined,
      items: rhythms.byHour.map((value, h) => ({
        label: formatHourShort(h),
        value,
        highlight: rhythms.busiestHour?.hour === h,
      })),
      caption: rhythms.busiestHour
        ? `${formatNumber(rhythms.busiestHour.count)} messages in that one hour.`
        : undefined,
      skin: "ink",
    });

    cards.push({
      id: "months",
      kind: "bars",
      label: "Timeline",
      title: "Month by month",
      items: rhythms.byMonth.map((value, m) => ({
        label: formatMonth(m),
        value,
        highlight: rhythms.busiestMonth?.month === m,
      })),
      caption: rhythms.busiestMonth
        ? `${formatMonth(rhythms.busiestMonth.month, "long")} was ${
            spectator ? "the" : "your"
          } loudest month, with ${formatNumber(rhythms.busiestMonth.count)} messages.`
        : undefined,
      skin: "acid",
    });
  }

  // Report picks (chosen in the report section) override the default top-6 words / top phrase.
  const pickedWords = report.picks?.words;
  const pickedPhrases = report.picks?.phrases;
  const storyWords = (
    pickedWords ? expression.topWords.filter((w) => pickedWords.includes(w.word)) : expression.topWords
  ).slice(0, STORY_WORD_LIMIT);
  const storyPhrase = pickedPhrases
    ? expression.topPhrases.find((p) => pickedPhrases.includes(p.phrase))
    : expression.topPhrases[0];

  if (storyWords.length > 0) {
    cards.push({
      id: "words",
      kind: "words",
      label: "Expression",
      title: spectator ? "Words the chat wore out" : "Words you wore out",
      words: storyWords,
      caption: storyPhrase
        ? `And ${spectator ? "the chat" : "you"} said “${storyPhrase.phrase}” ${formatNumber(
            storyPhrase.count,
          )} times.`
        : undefined,
      skin: "ink",
    });
  }

  if (expression.topEmojis.length > 0) {
    cards.push({
      id: "emojis",
      kind: "emojis",
      label: "Expression",
      title: "Emoji hall of fame",
      emojis: expression.topEmojis.slice(0, 8),
      caption:
        totals.messages > 0
          ? `${formatNumber(totals.emojis)} emojis all year. That’s ${(totals.emojis / totals.messages).toFixed(1)} per message.`
          : undefined,
      skin: "solar",
    });
  }

  const mediaItems = MEDIA_LABELS.filter(([key]) => media[key] > 0).map(([key, label]) => ({
    label,
    value: media[key],
    display: formatNumber(media[key]),
  }));
  if (mediaItems.length > 0 || totals.links > 0) {
    const all =
      totals.links > 0
        ? [...mediaItems, { label: "Links", value: totals.links, display: formatNumber(totals.links) }]
        : mediaItems;
    cards.push({
      id: "media",
      kind: "bars",
      label: "Shared",
      title: spectator ? "What they shared" : "What you sent each other",
      items: all,
      caption: totals.links > 0 ? `${formatNumber(totals.links)} links made the rounds.` : undefined,
      skin: "bone",
    });
  }

  if (report.isGroup && report.participants.length > 2) {
    cards.push({
      id: "leaderboard",
      kind: "bars",
      label: "The group",
      title: "Leaderboard",
      items: report.participants.slice(0, 5).map((p) => ({
        label: p.name,
        value: p.messages,
        display: `${formatNumber(p.messages)} msgs (${formatPercent(p.share)})`,
        highlight: report.me !== null && p.name === report.me,
      })),
      skin: "acid",
    });
  }

  const replyTime =
    connection.myMedianReplyMs !== null
      ? {
          label: "Your reply time",
          value: formatDuration(connection.myMedianReplyMs),
          hint: "median",
        }
      : {
          label: "Your reply time",
          value: spectator ? "None" : "Not enough data",
          hint: spectator ? "no messages sent" : "no replies to measure",
        };

  cards.push({
    id: "connection",
    kind: "grid",
    label: "Connection",
    title: spectator ? "How you watched" : "How you show up",
    grid: [
      replyTime,
      {
        label: "Chats you started",
        value:
          connection.sessions > 0
            ? `${formatNumber(meStats?.sessionsStarted ?? 0)} of ${formatNumber(connection.sessions)}`
            : "Not enough data",
      },
      { label: "Double texts", value: formatNumber(meStats?.bursts ?? 0) },
      {
        label: "Fastest replier",
        value: connection.fastestReplier ? connection.fastestReplier.name : "Not enough data",
        hint: connection.fastestReplier
          ? formatDuration(connection.fastestReplier.medianMs)
          : undefined,
      },
    ],
    caption:
      rhythms.longestSilence && rhythms.longestSilence.days > 0
        ? `${spectator ? "The" : "Your"} longest quiet stretch was ${formatNumber(
            rhythms.longestSilence.days,
          )} days in ${formatMonth(Number(rhythms.longestSilence.start.slice(5, 7)) - 1, "long")}. Not bad.`
        : undefined,
    skin: "bone",
  });

  cards.push({
    id: "archetype",
    kind: "archetype",
    label: "Your archetype",
    title: archetype.title,
    subtitle: archetype.tagline,
    caption: archetype.blurb,
    archetype,
    grid: [
      {
        label: spectator ? "Messages in chat" : "Messages",
        value: formatNumber(totals.messages),
      },
      { label: "Top emoji", value: expression.topEmojis[0]?.emoji ?? "None" },
      {
        label: "Peak hour",
        value: rhythms.busiestHour ? formatHour(rhythms.busiestHour.hour) : "Not enough data",
      },
      {
        label: "Longest streak",
        value: rhythms.longestStreak ? `${formatNumber(rhythms.longestStreak.days)} days` : "Not enough data",
      },
    ],
    skin: base,
  });

  const outroTitle =
    yearLabel === "All time"
      ? spectator
        ? "That was the whole chat in one chat."
        : "That was your whole chat in one chat."
      : spectator
        ? `That was ${yearLabel} in one chat.`
        : `That was your ${yearLabel} in one chat.`;

  cards.push({
    id: "outro",
    kind: "outro",
    label: "Whatstat",
    title: outroTitle,
    subtitle:
      "Everything above ran on your device. Your chat was never uploaded, and your Wrapped was saved only on this device.",
    caption: "Export another chat and drop it in to make another Wrapped, and compare.",
    skin: "ink",
  });

  return cards;
}
