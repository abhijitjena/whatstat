export type Platform = "android" | "ios" | "unknown";

export type MediaKind =
  | "image"
  | "video"
  | "audio"
  | "sticker"
  | "gif"
  | "document"
  | "contact"
  | "location"
  | "poll";

export type MessageKind = "text" | "media" | "system" | "deleted" | "meta";

export interface Message {
  /** Epoch milliseconds (local time of the exporter). */
  timestamp: number;
  /** null for system messages. */
  sender: string | null;
  text: string;
  kind: MessageKind;
  mediaKind?: MediaKind;
  links: string[];
}

export type IngestWarningCode =
  | "unrecognized-lines"
  | "out-of-order"
  | "empty"
  | "unreadable-file"
  | "no-chat-text"
  | "too-large"
  | "too-many-files";

export interface IngestWarning {
  code: IngestWarningCode;
  message: string;
  file: string;
  count?: number;
}

export interface Chat {
  /** Stable identity across exports of the same conversation (title + participants). */
  key: string;
  title: string;
  /** True when the file carried no chat name (e.g. `_chat.txt`) and `title` is a fallback. */
  titlePlaceholder: boolean;
  sourceName: string;
  platform: Platform;
  messages: Message[];
  participants: string[];
  isGroup: boolean;
  firstTimestamp: number;
  lastTimestamp: number;
  years: number[];
  warnings: IngestWarning[];
}

export interface IngestFile {
  name: string;
  bytes: Uint8Array;
}

export interface IngestResult {
  chats: Chat[];
  warnings: IngestWarning[];
}

export interface PeriodInfo {
  startTs: number;
  endTs: number;
  days: number;
}

export interface LongestMessageInfo {
  chars: number;
  words: number;
  sender: string | null;
}

export interface Totals {
  messages: number;
  sent: number;
  received: number;
  words: number;
  chars: number;
  avgMessageLength: number;
  avgWordsPerMessage: number;
  longestMessage: LongestMessageInfo | null;
  activeDays: number;
  avgMessagesPerActiveDay: number;
  emojis: number;
  links: number;
}

export interface ParticipantStats {
  name: string;
  messages: number;
  share: number;
  words: number;
  avgWords: number;
  emojis: number;
  emojiRate: number;
  media: number;
  links: number;
  topEmoji: { emoji: string; count: number } | null;
  medianReplyMs: number | null;
  sessionsStarted: number;
  bursts: number;
}

export interface Rhythms {
  byMonth: number[];
  /** Index 0 = Monday. */
  byWeekday: number[];
  byHour: number[];
  /** 7 days (Mon-first) x 24 hours. */
  heatmap: number[][];
  busiestDay: { date: string; count: number } | null;
  busiestMonth: { month: number; count: number } | null;
  busiestHour: { hour: number; count: number } | null;
  longestStreak: { days: number; start: string; end: string } | null;
  longestSilence: { days: number; start: string; end: string } | null;
  firstMessage: { timestamp: number; sender: string | null } | null;
  lastMessage: { timestamp: number; sender: string | null } | null;
  nightShare: number;
  morningShare: number;
  weekendShare: number;
}

export interface Expression {
  topWords: { word: string; count: number }[];
  topEmojis: { emoji: string; count: number }[];
  topPhrases: { phrase: string; count: number }[];
}

export interface Connection {
  medianReplyMs: number | null;
  avgReplyMs: number | null;
  myMedianReplyMs: number | null;
  fastestReplier: { name: string; medianMs: number } | null;
  slowestReplier: { name: string; medianMs: number } | null;
  sessions: number;
  initiators: { name: string; count: number }[];
  bursts: number;
}

export interface MediaBreakdown {
  image: number;
  video: number;
  audio: number;
  sticker: number;
  gif: number;
  document: number;
  contact: number;
  location: number;
  poll: number;
}

export interface Archetype {
  id: string;
  title: string;
  tagline: string;
  blurb: string;
}

/** What the user chose to keep from the Expression lists for the story cards. */
export interface StoryPicks {
  words?: string[];
  phrases?: string[];
}

export interface WrappedReport {
  version: 1;
  chatKey: string;
  title: string;
  platform: Platform;
  year: number | "all";
  me: string | null;
  /** True when the user chose Spectator: they sent no messages in this window. */
  spectator?: boolean;
  isGroup: boolean;
  participants: ParticipantStats[];
  totals: Totals;
  rhythms: Rhythms;
  expression: Expression;
  connection: Connection;
  media: MediaBreakdown;
  archetype: Archetype;
  period: PeriodInfo;
  picks?: StoryPicks;
}
